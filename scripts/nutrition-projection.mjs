import {
  additionalForProfile,
  ADDITIONAL_RULES_VERSION,
} from "./nutrition-additional.mjs";
import { sha256 } from "./nutrition-usda.mjs";
import {
  RULES_VERSION,
  foodReferenceKey,
  readFoodSnapshot,
  calculateRecipe,
  ensure,
} from "./nutrition-model.mjs";

function calculateProfile(profile, snapshots) {
  const foodRecords = [];
  const resolve = (food) => {
    const record = readFoodSnapshot(
      snapshots.get(foodReferenceKey(food)) ?? {},
      food,
    );
    foodRecords.push(record);
    return record;
  };
  let values,
    calculation = null;
  if (profile.method === "usda_direct") values = resolve(profile.food).per_100g;
  else {
    ensure(
      profile.process?.retention_correction === "not_applied",
      "当前未实现营养保留率校正，不得声称已校正",
    );
    if (
      !["household_serving_assumption", "household_recipe_assumption"].includes(
        profile.final_weight?.method,
      )
    )
      ensure(
        profile.process?.no_heating_after_weighing === true &&
          profile.process?.all_edible_material_retained === true,
        "当前计算规则仅支持无后续加热且全部保留的组合，或明确标记的家庭份蒸制估算",
      );
    calculation = calculateRecipe(
      profile.ingredients.map((ingredient) => ({
        ...ingredient,
        per_100g: resolve(ingredient.food).per_100g,
      })),
      profile.final_weight,
      profile.process,
    );
    values = calculation.per_100g;
  }
  ensure(
    Object.values(values).some((value) => value !== null),
    "已审核方案没有可发布的每100g数值",
  );
  ensure(
    profile.method === "recipe_estimate"
      ? foodRecords.some((food) => food.source.provider)
      : foodRecords.every((food) => !food.source.provider),
    "营养方法与实际食材来源不符，不可把其他来源伪装为USDA",
  );
  const complete = Object.values(values).every((value) => value !== null);
  const energyFromMacros = [
    values.protein_g,
    values.carbohydrate_g,
    values.fat_g,
  ].every((value) => value !== null)
    ? values.protein_g * 4 + values.carbohydrate_g * 4 + values.fat_g * 9
    : null;
  const warnings =
    energyFromMacros !== null &&
    values.energy_kcal !== null &&
    Math.abs(energyFromMacros - values.energy_kcal) >
      Math.max(10, values.energy_kcal * 0.2)
      ? ["4/4/9粗略折算与来源热量差异较大，保留来源热量，请复核"]
      : [];

  return {
    foodRecords,
    values,
    calculation,
    energyFromMacros,
    warnings,
    complete,
  };
}

export function projectProfile(profile, recipe, source, snapshots) {
  const {
    foodRecords,
    values,
    calculation,
    energyFromMacros,
    warnings,
    complete,
  } = calculateProfile(profile, snapshots);
  const sourceVersion = sha256(
    JSON.stringify({
      profile,
      sources: foodRecords.map((food) => food.source.raw_sha256),
      rules: RULES_VERSION,
      additional_rules: ADDITIONAL_RULES_VERSION,
    }),
  ).slice(0, 16);
  const compositionReference =
    profile.process?.method === "edible_weight_normalization";
  const serving =
    calculation?.final_edible_g === profile.serving_g && profile.serving_g
      ? {
          label: "一人份",
          grams: profile.serving_g,
          nutrients: calculation.total,
        }
      : null;
  const summary = {
    id: profile.id,
    recipe_id: profile.recipe_id,
    recipe_blob_sha: profile.recipe_blob_sha,
    version: profile.version,
    ...(profile.serving_g !== undefined
      ? { serving_g: profile.serving_g }
      : {}),
    ...(serving ? { per_serving: serving } : {}),
    ...(profile.supersedes ? { supersedes: profile.supersedes } : {}),
    data_version: sourceVersion,
    status: "reference",
    review_status: "approved",
    method: profile.method,
    ...(compositionReference
      ? { reference_kind: "single_food_composition" }
      : {}),
    ...(profile.estimation_level
      ? { estimation_level: profile.estimation_level }
      : {}),
    ...(profile.recipe_basis ? { recipe_basis: profile.recipe_basis } : {}),
    ...([
      "household_serving_assumption",
      "household_recipe_assumption",
    ].includes(profile.final_weight?.method)
      ? {
          estimate_confidence: profile.estimate_confidence,
          final_weight: profile.final_weight,
          retention_correction: profile.process.retention_correction,
        }
      : {}),
    basis: "per_100g",
    completeness: complete ? "complete" : "partial",
    scope: profile.scope,
    match: profile.match,
    per_100g: values,
    additional_nutrients: additionalForProfile(foodRecords, calculation),
    source: {
      name: [...new Set(foodRecords.map((food) => food.source.name))].join(
        " + ",
      ),
      url: foodRecords[0].source.url,
      version: sourceVersion,
      fdc_ids: foodRecords
        .map((food) => food.source.fdc_id)
        .filter(Number.isSafeInteger),
      ...(profile.method === "recipe_estimate"
        ? {
            providers: [
              ...new Set(
                foodRecords.map((food) => food.source.provider ?? "usda"),
              ),
            ],
            food_ids: foodRecords
              .filter((food) => food.source.provider)
              .map((food) => ({
                provider: food.source.provider,
                id: food.source.food_id,
              })),
          }
        : {}),
    },
    rules_version: RULES_VERSION,
    is_estimate:
      !compositionReference &&
      ["usda_recipe_estimate", "recipe_estimate"].includes(profile.method),
    requires_independent_match: true,
  };
  const content = {
    schema_version: 1,
    ...summary,
    recipe_source: {
      url: recipe.source_url,
      ...(recipe.origin === "project"
        ? { origin: "project", version: recipe.version }
        : { source_commit: source.source_commit }),
      blob_sha: recipe.blob_sha,
    },
    profile,
    source_records: foodRecords,
    calculation,
    quality_checks: { energy_from_macros_kcal: energyFromMacros, warnings },
    disclaimer:
      "仅供营养参考或配方估算，不代表用户实际摄入。图片匹配不能代替营养匹配。",
  };
  const text = JSON.stringify(content, null, 2) + "\n";
  const digest = sha256(text);
  summary.details = {
    path: `assets/nutrition/${profile.id}.${digest.slice(0, 16)}.json`,
    bytes: Buffer.byteLength(text),
    sha256: digest,
  };

  return { summary, file: { path: summary.details.path, text } };
}

export function artworkDefault(profile, summary, previous) {
  const {
    per_100g: values,
    per_serving: serving,
    data_version: sourceVersion,
  } = summary;
  const compositionReference =
    summary.reference_kind === "single_food_composition";
  if (previous?.status === "reference")
    for (const [key, value] of Object.entries(previous.per_100g))
      ensure(
        value === null || value === values[key],
        "已有有效营养发生变化，须显式审核迁移，不能静默覆盖",
      );
  return {
    status: "reference",
    basis: "per_100g",
    serving_g: summary.serving_g ?? null,
    ...(serving ? { per_serving: serving } : {}),
    scope: profile.scope,
    per_100g: values,
    source: summary.source,
    ...previous,
    additional_nutrients: summary.additional_nutrients,
    profile_id: profile.id,
    recipe_id: profile.recipe_id,
    review_status: "approved",
    method: profile.method,
    ...(compositionReference
      ? { reference_kind: "single_food_composition" }
      : {}),
    ...(profile.recipe_basis
      ? {
          recipe_basis: profile.recipe_basis,
          is_estimate:
            !compositionReference &&
            ["usda_recipe_estimate", "recipe_estimate"].includes(
              profile.method,
            ),
        }
      : {}),
    match: profile.match,
    data_version: sourceVersion,
    completeness: summary.completeness,
    rules_version: RULES_VERSION,
    details: summary.details,
    requires_independent_match: true,
  };
}
