import type { MealCatalog } from "./meal-planner.mjs";
export interface MealDescriptor {
  path: "meals/index.json";
  version: string;
  nutrition_version: string;
  bytes: number;
  sha256: string;
}
export function validateMealDescriptor(
  value: unknown,
  nutritionVersion: unknown,
): asserts value is MealDescriptor;
export function validateMealCatalog(
  data: unknown,
  nutritionVersion?: string,
): MealCatalog;
export function decodeMealCatalog(
  bytes: ArrayBuffer,
  descriptor?: MealDescriptor,
  nutritionVersion?: string,
): Promise<MealCatalog>;
