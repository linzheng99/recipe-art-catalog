import type { MealDescriptor } from "./meal-integrity.mjs";
import type {
  FoodReference,
  NutritionProfile as PublishedNutritionProfile,
  AdditionalNutrition,
} from "./nutrition-client.mjs";
export type ServingSort = "catalog" | "energy_kcal" | "protein_g";

export interface Variant {
  path: string;
  width: number;
  height: number;
  bytes: number;
  sha256: string;
}

export interface RecipeContent {
  introduction: string;
  difficulty: string | null;
  sections: { heading: string; markdown: string }[];
}

export interface ReferenceRecipe {
  id: string;
  name: string;
  url: string;
  origin?: "project";
  version?: string;
  entry_type?: "generic_food";
  license?: "CC-BY-SA-4.0";
  details?: RecipeContent | null;
}

export interface NutritionReference {
  additional_nutrients?: AdditionalNutrition;
  final_weight?: { grams: number; is_measured?: boolean };
  recipe_id?: string;
  match?: {
    edible_part?: string;
    brand?: string | null;
    food_proxies?: { target: string; reference_name: string }[];
  };
  details?: { path: string; bytes: number; sha256: string };
  estimation_level?: "food_group_proxy";
  status: "unknown" | "reference";
  method?: "usda_direct" | "usda_recipe_estimate" | "recipe_estimate";
  reference_kind?: "single_food_composition";
  review_status?: "approved" | "pending";
  profile_id?: string;
  basis: "per_100g" | null;
  scope: string | null;
  per_100g: {
    energy_kcal: number | null;
    protein_g: number | null;
    carbohydrate_g: number | null;
    fat_g: number | null;
  };
  per_serving?: PublishedNutritionProfile["per_serving"];
  source: { url: string; version: string } | null;
}

export interface NutritionProfile extends NutritionReference {
  id: string;
  recipe_id: string;
  review_status: "approved" | "pending";
}

export interface Artwork {
  key: string;
  name: string;
  aliases: string[];
  category: string;
  preparation?: "boiled" | "blanched" | "steamed";
  generation?: {
    prompt: string;
    correction: { prompt: string; reason: string } | null;
    tool: string;
    style_reference: string;
    source_file: string;
  } | null;
  variants: Record<"256" | "512", Variant>;
  reference_recipes: ReferenceRecipe[];
  recipe_details?: { path: string; bytes: number; sha256: string };
  search_terms?: string[];
  difficulty?: number[];
  nutrition: NutritionReference;
  nutrition_profiles?: NutritionProfile[];
  food_ids?: string[];
  food_count?: number;
  food_references?: FoodReference[];
  product_cards?: ProductCard[];
}

export interface ProductCard {
  id: string;
  name: string;
  search_terms: string[];
}

export type GalleryCard = Artwork & {
  product?: { artwork: Artwork; card: ProductCard };
};

export interface Catalog {
  meal_catalog?: MealDescriptor;
  nutrition_catalog?: { version: string };
  schema_version: 1;
  version: string;
  coverage: {
    artworks: number;
    recipes: number;
    pending: number;
    excluded_templates: number;
  };
  artworks: Artwork[];
}
