import type { FoodReference, NutrientValues } from "./nutrition-client.mjs";
import { safeExternalURL } from "./catalog-urls";
import { validAdditionalNutrition } from "./nutrition-portion";

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;
const validValues = (v: unknown): v is NutrientValues =>
  isRecord(v) &&
  ["energy_kcal", "protein_g", "carbohydrate_g", "fat_g"].every(
    (key) =>
      v[key] === null ||
      (typeof v[key] === "number" && Number.isFinite(v[key]) && v[key] >= 0),
  );
const validSource = (v: unknown) =>
  isRecord(v) &&
  typeof v.url === "string" &&
  safeExternalURL(v.url) &&
  typeof v.version === "string" &&
  v.version.length > 0;

export function parseFoodReferences(
  value: unknown,
  artworkKey: string,
  expectedIDs?: string[],
): FoodReference[] {
  if (!Array.isArray(value)) throw new Error("Invalid food references");
  const ids = new Set<string>();
  for (const food of value) {
    if (
      !isRecord(food) ||
      typeof food.id !== "string" ||
      !/^food-[a-z0-9-]+$/.test(food.id) ||
      ids.has(food.id) ||
      food.artwork_key !== artworkKey ||
      typeof food.name !== "string" ||
      !["generic_food", "branded_food"].includes(String(food.kind)) ||
      (food.brand !== null && typeof food.brand !== "string") ||
      typeof food.market !== "string" ||
      !isRecord(food.nutrition)
    )
      throw new Error("Invalid food reference");
    ids.add(food.id);
    const n = food.nutrition;
    if (!validAdditionalNutrition(n.additional_nutrients))
      throw new Error("Invalid additional nutrients");
    if (
      !["reference", "unknown"].includes(String(n.status)) ||
      typeof n.scope !== "string" ||
      !validValues(n.per_100g)
    )
      throw new Error("Invalid food nutrition");
    if (n.status === "unknown") {
      if (
        n.source !== null ||
        n.basis !== null ||
        n.method !== null ||
        n.per_serving !== null ||
        n.review_status !== "reviewed_without_reference" ||
        Object.values(n.per_100g).some((v) => v !== null)
      )
        throw new Error("Invalid unknown food nutrition");
    } else {
      if (n.review_status !== "approved" || !validSource(n.source))
        throw new Error("Invalid food source");
      if (n.method === "official_label") {
        if (
          food.kind !== "branded_food" ||
          !food.brand ||
          !["CN-mainland", "HK"].includes(food.market) ||
          n.basis !== "per_serving" ||
          !isRecord(n.per_serving) ||
          typeof n.per_serving.label !== "string" ||
          !validValues(n.per_serving.nutrients) ||
          Object.values(n.per_serving.nutrients).every((v) => v === null) ||
          n.per_serving.grams !== null ||
          (n.per_serving.milliliters !== undefined &&
            (typeof n.per_serving.milliliters !== "number" ||
              !Number.isFinite(n.per_serving.milliliters) ||
              n.per_serving.milliliters <= 0)) ||
          Object.values(n.per_100g).some((v) => v !== null)
        )
          throw new Error("Invalid official serving reference");
      } else if (
        food.kind !== "generic_food" ||
        n.method !== "usda_direct" ||
        n.basis !== "per_100g" ||
        n.per_serving !== null ||
        Object.values(n.per_100g).every((v) => v === null)
      )
        throw new Error("Invalid generic food reference");
    }
    if (food.fallback !== undefined) {
      const f = food.fallback;
      if (
        !isRecord(f) ||
        (food.kind === "generic_food" && n.status !== "unknown") ||
        f.requires_explicit_acceptance !== true ||
        f.estimation_level !== "food_group_proxy" ||
        f.target_food_id !== food.id ||
        f.reference_food_id !== food.fallback_food_id ||
        typeof f.notice !== "string" ||
        !validValues(f.per_100g) ||
        !validSource(f.source)
      )
        throw new Error("Invalid food fallback");
      if (f.basis === "per_100g_as_sold" || f.per_package !== undefined) {
        const portion = f.per_package;
        if (
          food.kind !== "branded_food" ||
          f.basis !== "per_100g_as_sold" ||
          !isRecord(portion) ||
          typeof portion.grams !== "number" ||
          !Number.isFinite(portion.grams) ||
          portion.grams <= 0 ||
          !validValues(portion.nutrients)
        )
          throw new Error("Invalid dry package reference");
      } else if (typeof f.reference_food_id !== "string")
        throw new Error("Invalid fallback food ID");
    }
  }
  if (
    expectedIDs &&
    (ids.size !== expectedIDs.length || expectedIDs.some((id) => !ids.has(id)))
  )
    throw new Error("Food reference mapping mismatch");
  return value as FoodReference[];
}
