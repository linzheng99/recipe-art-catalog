import { foodReport } from "./nutrition-report.mjs";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { writeFrontendNotices } from "./frontend-notices.mjs";
import { loadGenerationPrompts } from "./generation-prompts.mjs";
import { loadRecipeContents } from "./recipe-content.mjs";
import { uniqueIndex } from "./catalog-index.mjs";
import { validateImages, publishCatalog } from "./catalog-output.mjs";
import { createSearchTerms } from "./search-index.mjs";
import { loadNutritionCatalog } from "./nutrition-catalog.mjs";
import { createNutritionLite } from "./nutrition-lite.mjs";
import { loadRecipeSources } from "./recipe-sources.mjs";
import { loadFoodCatalog, FOOD_RULES_VERSION } from "./food-catalog.mjs";
import { buildMealCatalog } from "./meal-catalog.mjs";

export const root = fileURLToPath(new URL("../", import.meta.url));
const readJSON = async (filename) =>
  JSON.parse(await readFile(path.join(root, filename), "utf8"));
const hash = (value) => createHash("sha256").update(value).digest("hex");
const normalize = (name) => name.normalize("NFKC").replace(/\s+/g, "");
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const indexVariants = (variants) =>
  uniqueIndex(variants.artworks, (v) => v.key, "衍生图 key");
export function assemble(
  source,
  config,
  variants,
  nutrition,
  prompts = new Map(),
  recipeContents = new Map(),
  nutritionCatalog = null,
  foodCatalog = null,
  nutritionLite = nutritionCatalog
    ? createNutritionLite(nutritionCatalog.index)
    : null,
  mealDescriptor,
) {
  const recipes = uniqueIndex(source.recipes, (r) => r.id, "菜谱 ID");
  const images = variants instanceof Map ? variants : indexVariants(variants);
  const byArtwork = Map.groupBy(foodCatalog?.foods ?? [], (f) => f.artwork_key);
  const keys = new Set(),
    names = new Set(),
    covered = new Map();
  const artworks = config.artworks.map((artwork) => {
    assert(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(artwork.key) && !keys.has(artwork.key),
      "非法或重复 key",
    );
    keys.add(artwork.key);
    for (const name of [artwork.name, ...artwork.aliases]) {
      assert(
        typeof name === "string" &&
          normalize(name) &&
          !names.has(normalize(name)),
        "空名字或别名冲突",
      );
      names.add(normalize(name));
    }
    assert(artwork.recipe_ids.length > 0, "缺少菜谱来源");
    const references = artwork.recipe_ids.map((id) => {
      const recipe = recipes.get(id);
      assert(
        recipe && recipe.category !== "template" && !covered.has(id),
        "菜谱ID缺失或重复覆盖",
      );
      covered.set(id, artwork.key);
      return recipe;
    });
    const image = images.get(artwork.key);
    assert(image?.variants, `缺少衍生图 ${artwork.key}，先运行 Python 压图`);
    const reference = nutrition.entries[artwork.key] ?? {
      status: "unknown",
      basis: null,
      serving_g: null,
      scope: null,
      per_100g: {
        energy_kcal: null,
        protein_g: null,
        carbohydrate_g: null,
        fat_g: null,
      },
      source: null,
    };
    assert(["unknown", "reference"].includes(reference.status), "营养状态错误");
    assert(
      reference.basis === null || reference.basis === "per_100g",
      "当前只支持每100克参考值",
    );
    for (const key of ["energy_kcal", "protein_g", "carbohydrate_g", "fat_g"]) {
      const value = reference.per_100g[key];
      assert(
        value === null || (Number.isFinite(value) && value >= 0),
        "非法营养值",
      );
      if (value !== null)
        assert(
          reference.status === "reference" &&
            reference.basis === "per_100g" &&
            reference.scope &&
            reference.source?.url &&
            reference.source?.version,
          "数值必须有基准、适用范围和来源版本",
        );
      if (reference.status === "unknown") assert(value === null, "未知不能填0");
    }
    const foodReferences = byArtwork.get(artwork.key) ?? [];
    const productCards = foodReferences.filter((food) => food.catalog_card);
    return {
      key: artwork.key,
      name: artwork.name,
      aliases: artwork.aliases,
      category: references[0].category,
      ...(references[0].preparation
        ? { preparation: references[0].preparation }
        : {}),
      recipe_ids: artwork.recipe_ids,
      illustration_only: true,
      reference_recipes: references.map(
        ({
          id,
          name,
          category,
          source_url,
          blob_sha,
          origin,
          version,
          entry_type,
          license,
        }) => ({
          id,
          name,
          category,
          url: source_url,
          blob_sha,
          ...(origin === "project" ? { origin, version } : {}),
          ...(entry_type ? { entry_type } : {}),
          ...(license ? { license } : {}),
          details: recipeContents.get(id) ?? null,
        }),
      ),
      nutrition: reference,
      ...(foodReferences.length ? { food_references: foodReferences } : {}),
      ...(productCards.length
        ? {
            product_cards: productCards.map(({ id, name }) => ({
              id,
              name,
              search_terms: createSearchTerms({
                name,
                aliases: [artwork.name, ...artwork.aliases],
                reference_recipes: [],
              }),
            })),
          }
        : {}),
      ...(nutritionCatalog?.byArtwork.has(artwork.key)
        ? { nutrition_profiles: nutritionCatalog.byArtwork.get(artwork.key) }
        : {}),
      generation: prompts.get(artwork.key) ?? null,
      variants: image.variants,
    };
  });
  const catalog = {
    schema_version: 1,
    source: {
      name: source.source,
      commit: source.source_commit,
      url: source.dashboard_url,
      license: source.license,
      license_url: source.license_url,
    },
    image_usage: "菜品示意图，不是用户照片；配方、营养与过敏信息需单独核实。",
    ...(source.additional_sources
      ? { additional_recipe_sources: source.additional_sources }
      : {}),
    ...(nutritionCatalog
      ? {
          nutrition_catalog: {
            schema_version: 1,
            path: "nutrition/index.json",
            version: nutritionCatalog.index.version,
            coverage: nutritionCatalog.index.coverage,
            lite: nutritionLite.descriptor,
          },
        }
      : {}),
    ...(mealDescriptor ? { meal_catalog: mealDescriptor } : {}),
    reuse: {
      scope: [
        "independent_artwork",
        "original_code",
        "generation_prompts",
        "original_catalog_content",
      ],
      allowed_users: "anyone",
      free_of_charge: true,
      commercial_use: true,
      modification: true,
      redistribution: true,
      additional_permission_required: false,
      license_path: "licenses/PROJECT-REUSE.txt",
      third_party_notices_path: "THIRD_PARTY_NOTICES.md",
    },
    coverage: {
      artworks: artworks.length,
      recipes: covered.size,
      pending: source.recipes.filter(
        (recipe) => recipe.category !== "template" && !covered.has(recipe.id),
      ).length,
      excluded_templates: source.recipes.filter(
        (recipe) => recipe.category === "template",
      ).length,
    },
    artworks,
    recipes: source.recipes.map(({ id, name, category, source_url }) => ({
      id,
      name,
      category,
      source_url,
      artwork_key: covered.get(id) ?? null,
      status: covered.has(id)
        ? "ready"
        : category === "template"
          ? "excluded"
          : "pending",
    })),
  };
  return {
    schema_version: 1,
    version: hash(JSON.stringify(catalog)).slice(0, 16),
    ...catalog,
  };
}

export async function build({ check = false } = {}) {
  await writeFrontendNotices(root, { check });
  const [source, config, variants, nutrition] = await Promise.all([
    loadRecipeSources(root),
    ...[
      "catalog/illustrations.json",
      "catalog/variants.json",
      "catalog/nutrition.json",
    ].map(readJSON),
  ]);
  const images = indexVariants(variants);
  const [prompts, recipeContents, nutritionCatalog] = await Promise.all([
    loadGenerationPrompts(root),
    loadRecipeContents(root, source, config),
    loadNutritionCatalog(root, source, config, nutrition),
  ]);
  const foodCatalog = await loadFoodCatalog(
    root,
    nutritionCatalog.index.profiles,
    config.artworks.map((artwork) => ({
      ...artwork,
      variants: images.get(artwork.key)?.variants,
    })),
  );
  if (foodCatalog.foods.length) {
    const { version, ...body } = nutritionCatalog.index;
    const extended = {
      ...body,
      food_rules_version: FOOD_RULES_VERSION,
      food_coverage: foodCatalog.coverage,
      foods: foodCatalog.foods,
      guidance: await readJSON("catalog/nutrition/guidance.json"),
    };
    nutritionCatalog.index = {
      ...extended,
      version: hash(JSON.stringify(extended)).slice(0, 16),
    };
    nutritionCatalog.report += foodReport(foodCatalog);
  }
  const nutritionLite = createNutritionLite(nutritionCatalog.index);
  const meals = await buildMealCatalog(
    root,
    await readJSON("catalog/meals.json"),
    nutritionCatalog.index,
    await readJSON("catalog/meal-artwork.json"),
  );
  const mealText = JSON.stringify(meals, null, 2) + "\n";
  const mealDescriptor = {
    path: "meals/index.json",
    version: meals.version,
    nutrition_version: meals.nutrition_version,
    bytes: Buffer.byteLength(mealText),
    sha256: hash(mealText),
  };
  const manifest = assemble(
    source,
    config,
    images,
    {
      ...nutrition,
      entries: { ...nutrition.entries, ...nutritionCatalog.defaults },
    },
    prompts,
    recipeContents,
    nutritionCatalog,
    foodCatalog,
    nutritionLite,
    mealDescriptor,
  );
  await validateImages(root, manifest, meals);
  const sizes = await publishCatalog({
    root,
    check,
    manifest,
    mealText,
    nutritionCatalog,
    nutritionLite,
  });
  console.log(
    `目录校验通过：${manifest.coverage.artworks}张图，${manifest.coverage.recipes}道菜，${sizes["manifest.json"]}B JSON；version=${manifest.version}`,
  );
  console.log("目录字节数（UTF-8）", sizes);
  return manifest;
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await build({ check: process.argv.includes("--check") });
