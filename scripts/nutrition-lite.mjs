import { createHash } from "node:crypto";

export function createNutritionLite(index) {
  const { profiles, recipes, ...metadata } = index;
  const byId = new Map();
  for (const profile of profiles) {
    if (!profile.id || byId.has(profile.id)) {
      throw new Error(`营养方案 ID 缺失或重复 ${profile.id}`);
    }
    byId.set(profile.id, profile);
  }
  const document = {
    ...metadata,
    format: "nutrition-lite",
    recipes: recipes.map((row) => {
      // 同一菜谱可能有多个计量口径，只有明确发布的默认值可自动取用。
      const primary = row.nutrition.profile_id;
      if (row.nutrition.status === "reference" || primary) {
        if (
          !primary ||
          primary !== row.nutrition.id ||
          row.nutrition.recipe_id !== row.recipe_id ||
          row.nutrition.status !== "reference" ||
          !row.profile_ids.includes(primary)
        ) {
          throw new Error(`默认营养引用不一致 ${row.recipe_id}`);
        }
      }
      const seen = new Set();
      const alternatives = [];
      for (const id of row.profile_ids) {
        const profile = byId.get(id);
        if (!profile || profile.recipe_id !== row.recipe_id || seen.has(id)) {
          throw new Error(
            `营养方案缺失、重复或关联错误 ${row.recipe_id} / ${id}`,
          );
        }
        seen.add(id);
        if (id !== primary) alternatives.push(profile);
      }
      return {
        recipe_id: row.recipe_id,
        artwork_key: row.artwork_key,
        name: row.name,
        status: row.status,
        review_status: row.review_status,
        profile_ids: row.profile_ids,
        nutrition: row.nutrition,
        ...(alternatives.length ? { nutrition_profiles: alternatives } : {}),
      };
    }),
  };
  const text = JSON.stringify(document) + "\n";
  return {
    document,
    text,
    descriptor: {
      path: "nutrition/index-lite.json",
      bytes: Buffer.byteLength(text),
      sha256: createHash("sha256").update(text).digest("hex"),
    },
  };
}
