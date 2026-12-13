import { createHash } from "node:crypto";

import { validateNutritionLinks } from "../src/lib/nutrition-integrity.mjs";

export function createNutritionLite(index) {
  const { profiles, recipes, ...metadata } = index;
  const byId = validateNutritionLinks(index);
  const document = {
    ...metadata,
    format: "nutrition-lite",
    recipes: recipes.map((row) => {
      // 同一菜谱可能有多个计量口径，只有明确发布的默认值可自动取用。
      const primary = row.nutrition.profile_id;
      const alternatives = row.profile_ids
        .filter((id) => id !== primary)
        .map((id) => byId.get(id));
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
