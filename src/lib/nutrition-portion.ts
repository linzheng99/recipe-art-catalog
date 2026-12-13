import type { NutritionReference } from "./catalog-types";

export function validAdditionalNutrition(value: unknown): boolean {
  if (value === undefined) return true;
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  const validValues = (values: unknown) => {
    if (!values || typeof values !== "object") return false;
    const row = values as Record<string, unknown>;
    return [
      "total_sugars_g",
      "added_sugars_g",
      "fiber_g",
      "sodium_mg",
      "saturated_fat_g",
    ].every(
      (key) =>
        row[key] === null ||
        (typeof row[key] === "number" &&
          Number.isFinite(row[key]) &&
          row[key] >= 0),
    );
  };
  return (
    typeof data.rules_version === "string" &&
    data.rules_version.length > 0 &&
    ["not_applied", "source_food"].includes(
      String(data.retention_correction),
    ) &&
    validValues(data.per_100g) &&
    (data.recipe_total === null || validValues(data.recipe_total))
  );
}

export function nutritionForGrams(
  values: NutritionReference["per_100g"],
  grams: number,
): NutritionReference["per_100g"] | null {
  if (!Number.isFinite(grams) || grams <= 0) return null;
  const result = { ...values };
  for (const key of Object.keys(values) as (keyof typeof values)[]) {
    const value = values[key];
    if (value !== null && (!Number.isFinite(value) || value < 0)) return null;
    const portion = value === null ? null : value * (grams / 100);
    if (portion !== null && !Number.isFinite(portion)) return null;
    result[key] = portion;
  }
  return result;
}
