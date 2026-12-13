import { uniqueIndex } from "./catalog-index.mjs";
import { readNutritionInput } from "./nutrition-input.mjs";
import { nutritionReport } from "./nutrition-report.mjs";
import { projectProfile, artworkDefault } from "./nutrition-projection.mjs";
import { additionalFields } from "./nutrition-additional.mjs";
import { sha256 } from "./nutrition-usda.mjs";
import {
  RULES_VERSION,
  validateProfile,
  emptyNutrients,
  ensure,
} from "./nutrition-model.mjs";
export async function loadNutritionCatalog(root, source, config, legacy) {
  return compileNutrition({
    source,
    config,
    legacy,
    ...(await readNutritionInput(root)),
  });
}
export function validateSupersessions(profiles) {
  const byId = uniqueIndex(profiles, (p) => p.id, "营养方案");
  for (const retired of profiles.filter(
    (p) => p.review.status === "withdrawn",
  )) {
    const visited = new Set();
    let current = retired;
    while (current.review.status === "withdrawn") {
      ensure(!visited.has(current.id), "营养方案替代关系存在循环");
      visited.add(current.id);
      const next = byId.get(current.review.superseded_by);
      ensure(
        next &&
          next.recipe_id === retired.recipe_id &&
          next.supersedes === current.id,
        "撤回方案没有可追溯的同配方替代方案",
      );
      current = next;
    }
    ensure(current.review.status === "approved", "替代链没有可用的已审核方案");
  }
}

function indexTasks(jobs) {
  const tasks = new Map();
  for (const [id, group] of Map.groupBy(jobs, (job) => job.recipe_id)) {
    const complete = group.filter((job) => job.status === "complete");
    const candidates = new Set(
      complete.flatMap((job) =>
        job.results.flatMap((result) => result.candidates.map((c) => c.fdc_id)),
      ),
    );
    tasks.set(id, {
      batch: group[0].batch_id,
      generated: complete.length > 0,
      failed: group.find((job) => job.status === "request_failed"),
      candidates,
    });
  }
  return tasks;
}
function validateReferences({ source, config, profiles, assessments, jobs }) {
  const recipes = uniqueIndex(source.recipes, (r) => r.id, "菜谱 ID");
  const artworkForRecipe = new Map();
  for (const artwork of config.artworks) {
    for (const id of artwork.recipe_ids) {
      ensure(!artworkForRecipe.has(id), `菜谱重复配图 ${id}`);
      artworkForRecipe.set(id, artwork);
    }
  }
  const evaluated = new Map();
  const tasks = indexTasks(jobs);
  validateSupersessions(profiles);
  for (const entry of assessments) {
    const recipe = recipes.get(entry.recipe_id);
    ensure(
      recipe &&
        artworkForRecipe.has(recipe.id) &&
        entry.recipe_blob_sha === recipe.blob_sha &&
        !evaluated.has(recipe.id),
      "评估映射缺失、重复或配方版本已变更",
    );
    ensure(
      [
        "candidate_pending",
        "missing_evidence",
        "no_match",
        "request_failed",
        "evaluated",
      ].includes(entry.status) &&
        entry.reasons?.length > 0 &&
        entry.evidence?.length > 0,
      "评估状态或依据缺失",
    );
    const candidates = tasks.get(entry.recipe_id)?.candidates;
    ensure(
      entry.candidate_fdc_ids.every((id) => candidates?.has(id)),
      "候选FDC ID没有原始检索依据",
    );
    evaluated.set(entry.recipe_id, entry);
  }
  for (const profile of profiles) {
    validateProfile(profile, recipes.get(profile.recipe_id));
    ensure(evaluated.has(profile.recipe_id), "营养方案没有配方评估记录");
  }
  return { recipes, artworkForRecipe, evaluated, tasks };
}
function projectIndex(
  { artworkForRecipe, recipes, evaluated, tasks },
  summaries,
  source,
) {
  const profilesByRecipe = Map.groupBy(summaries, (p) => p.recipe_id);
  const coverage = {
    total: artworkForRecipe.size,
    direct_reference: 0,
    recipe_estimate: 0,
    candidate_pending: 0,
    missing_evidence: 0,
    no_match: 0,
    request_failed: 0,
    not_assessed: 0,
  };
  const rows = [...artworkForRecipe].map(([id, artwork]) => {
    const approved = profilesByRecipe.get(id) ?? [];
    const assessment = evaluated.get(id);
    const { batch, generated, failed, candidates } = tasks.get(id) ?? {};
    const status = approved.some((profile) => profile.method === "usda_direct")
      ? "direct_reference"
      : approved.length
        ? "recipe_estimate"
        : assessment?.status === "evaluated"
          ? "candidate_pending"
          : (assessment?.status ??
            (generated
              ? "candidate_pending"
              : failed
                ? "request_failed"
                : "not_assessed"));
    coverage[status]++;
    return {
      recipe_id: id,
      artwork_key: artwork.key,
      name: recipes.get(id).name,
      batch_id: batch ?? null,
      status,
      review_status: approved.length
        ? "reference_available"
        : (assessment?.review_status ?? "not_reviewed"),
      blocker_code: assessment?.blocker_code ?? null,
      next_action: assessment?.next_action ?? null,
      evaluated_at: assessment?.evaluated_at ?? null,
      profile_ids: approved.map((profile) => profile.id),
      // 每篇菜谱直接带运行时营养摘要；同图多配方分别投影，使用方不必拼原始USDA数据。
      nutrition:
        approved.length === 1
          ? { ...approved[0], profile_id: approved[0].id }
          : {
              status: "unknown",
              basis: null,
              scope: null,
              per_100g: emptyNutrients(),
              source: null,
              requires_independent_match: true,
              reason:
                approved.length > 1
                  ? "multiple_scoped_profiles"
                  : "no_approved_reference",
            },
      reasons: assessment?.reasons ?? [
        generated
          ? "检索任务已完成，尚未核验配方与候选；无结果时仍须复核检索条件"
          : (failed?.reason ?? "尚未进入评估批次"),
      ],
      candidate_fdc_ids: assessment?.candidate_fdc_ids ?? [
        ...(candidates ?? []),
      ],
    };
  });
  const indexBody = {
    schema_version: 1,
    rules_version: RULES_VERSION,
    source_commit: source.source_commit,
    coverage,
    reference_quality: {
      food_group_proxy: rows.filter(
        (row) => row.nutrition.estimation_level === "food_group_proxy",
      ).length,
      other_available: rows.filter(
        (row) =>
          row.profile_ids.length &&
          row.nutrition.estimation_level !== "food_group_proxy",
      ).length,
    },
    profiles: summaries,
    additional_nutrient_coverage: Object.fromEntries(
      Object.keys(additionalFields).map((key) => [
        key,
        rows.filter(
          (row) => row.nutrition.additional_nutrients?.per_100g[key] != null,
        ).length,
      ]),
    ),
    recipes: rows,
    usage:
      "按recipe_id、配方版本和match条件独立核对；food_group_proxy是同类食物粗估，不代表原食材实测；候选与未知不可用于计算，不匹配时查询其他来源。",
  };
  const index = {
    ...indexBody,
    version: sha256(JSON.stringify(indexBody)).slice(0, 16),
  };
  return index;
}

export function compileNutrition(input) {
  const { profiles, source, snapshots, legacy } = input;
  const references = validateReferences(input);
  const { artworkForRecipe, recipes } = references;
  const byArtwork = new Map(),
    defaults = {},
    files = [],
    summaries = [];
  for (const profile of profiles) {
    if (profile.review.status !== "approved") continue;
    const { summary, file } = projectProfile(
      profile,
      recipes.get(profile.recipe_id),
      source,
      snapshots,
    );
    files.push(file);
    summaries.push(summary);
    const artwork = artworkForRecipe.get(profile.recipe_id);
    ensure(artwork, "营养方案没有对应插画");
    byArtwork.set(artwork.key, [
      ...(byArtwork.get(artwork.key) ?? []),
      summary,
    ]);
    if (profile.default_for_artwork) {
      ensure(
        artwork.recipe_ids.length === 1 && !defaults[artwork.key],
        "同图不同配方不得隐式设置通用默认营养",
      );

      defaults[artwork.key] = artworkDefault(
        profile,
        summary,
        legacy.entries[artwork.key],
      );
    }
  }
  for (const [key, value] of Object.entries(legacy.entries))
    ensure(
      value.status !== "reference" || defaults[key],
      "已有参考必须关联已审核默认方案，不能绕过营养审核流程",
    );

  const index = projectIndex(references, summaries, source);
  return { defaults, byArtwork, index, files, report: nutritionReport(index) };
}
