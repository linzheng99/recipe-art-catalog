export const mealNutrients: readonly [
  "energy_kcal",
  "protein_g",
  "carbohydrate_g",
  "fat_g",
  "sodium_mg",
  "fiber_g",
  "total_sugars_g",
  "added_sugars_g",
  "saturated_fat_g",
];
export const allergenLabels: Record<
  | "egg"
  | "milk"
  | "soy"
  | "wheat"
  | "oats"
  | "peanut"
  | "tree_nut"
  | "fish"
  | "crustacean",
  string
>;
export type Allergen = keyof typeof allergenLabels;
type Nutrients = Record<(typeof mealNutrients)[number], number | null>;
export interface MealItem {
  name: string;
  scope: string;
  unit: "g" | "serving";
  nutrients: Nutrients;
  serving_g: number | null;
  serving_label?: string;
  artwork_key?: string;
  ingredients: string[];
  contains: Allergen[];
  ingredient_status: "listed" | "unknown";
  source: { name: string; url: string; version: string };
  reference: {
    kind: string;
    recipe_id?: string;
    profile_id?: string;
    food_id?: string;
    brand?: string;
    market?: string;
    fdc_id?: number;
  };
}
export interface MealChoice {
  item_id: string;
  amount: number;
  unit?: MealItem["unit"];
}
export interface MealSlot extends MealChoice {
  id: string;
  role:
    | "staple"
    | "protein"
    | "produce"
    | "drink"
    | "dairy"
    | "side"
    | "sauce"
    | "oil";
  alternatives: MealChoice[];
  optional: boolean;
}
export interface MealPortion {
  grams: number | null;
  nutrients: Nutrients;
  allergens: {
    contains: Allergen[];
    ingredient_status: "listed" | "unknown";
    cross_contact: "unknown";
  };
}
export interface MealPlan {
  id: string;
  name: string;
  scene: string;
  method:
    | "home_recipe"
    | "canteen_estimate"
    | "takeaway_estimate"
    | "packaged_estimate"
    | "brand_serving_mix";
  heat: "none" | "microwave" | "stove";
  prep_minutes: number;
  channel: string;
  member_note: string;
  artwork?: {
    variants: Record<
      "256" | "512",
      {
        path: string;
        width: number;
        height: number;
        bytes: number;
        sha256: string;
      }
    >;
  };
  variations?: {
    id: string;
    name: string;
    changes: MealChanges;
    default_portion: MealPortion;
  }[];
  slots: MealSlot[];
  default_portion: MealPortion;
}
export interface MealCatalog {
  guidance?: {
    references: {
      id: string;
      title: string;
      url: string;
      version: string;
      use: string;
    }[];
  };
  schema_version: 1;
  version: string;
  nutrition_version: string;
  scenes: Record<string, string>;
  items: Record<string, MealItem>;
  meals: MealPlan[];
}
export type MealChanges = Record<string, Partial<MealChoice>>;
export function calculateMeal(
  plan: MealPlan,
  items: MealCatalog["items"],
  changes?: MealChanges,
  multiplier?: number,
): MealPortion;
export function matchesMeal(
  plan: MealPlan,
  result: MealPortion,
  filters?: {
    scene?: string;
    heat?: MealPlan["heat"];
    maxMinutes?: number;
    minProtein?: number;
    maxEnergy?: number;
    maxSodium?: number;
    minFiber?: number;
    excludeDeclaredAllergen?: Allergen;
  },
): boolean;

export function resolveMealChoice(
  slot: MealSlot,
  change?: Partial<MealChoice>,
): MealChoice;

export function validMealAmount(
  unit: MealItem["unit"],
  amount: number,
  optional: boolean,
): boolean;
