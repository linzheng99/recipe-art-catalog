export function validateNutritionLinks<T>(index: {
  profiles: T[];
  recipes: unknown[];
}): Map<string, T>;
export function restoreNutritionLite<T extends { recipes: unknown[] }>(
  lite: T,
): T & { profiles: unknown[] };
