export interface NutrientValues {
  energy_kcal: number | null;
  protein_g: number | null;
  carbohydrate_g: number | null;
  fat_g: number | null;
}
export interface AdditionalNutrition {
  rules_version: string;
  per_100g: {
    total_sugars_g: number | null;
    added_sugars_g: number | null;
    fiber_g: number | null;
    sodium_mg: number | null;
    saturated_fat_g: number | null;
  };
  recipe_total: AdditionalNutrition["per_100g"] | null;
  retention_correction: "not_applied" | "source_food";
}
export interface FoodReference {
  id: string;
  name: string;
  kind: "generic_food" | "branded_food";
  artwork_key: string;
  brand: string | null;
  market: string;
  images: Record<"256" | "512", string>;
  illustration_only: true;
  illustration_match: string;
  catalog_card?: true;
  nutrition: {
    status: "reference" | "unknown";
    review_status: "approved" | "reviewed_without_reference";
    method: "usda_direct" | "official_label" | null;
    basis: "per_100g" | "per_serving" | null;
    per_100g: NutrientValues;
    additional_nutrients?: AdditionalNutrition;
    per_serving: {
      label: string;
      grams: number | null;
      milliliters?: number;
      nutrients: NutrientValues;
      energy_kj?: number | null;
    } | null;
    scope: string;
    source: {
      url: string;
      version: string;
      publication_date?: string;
      retrieved_at?: string;
      [key: string]: unknown;
    } | null;
    requires_independent_match: true;
    profile_id?: string;
    recipe_id?: string;
  };
  fallback_food_id?: string;
  fallback?: {
    requires_explicit_acceptance: true;
    estimation_level: "food_group_proxy";
    target_food_id: string;
    reference_food_id?: string;
    basis?: "per_100g_as_sold";
    per_package?: { grams: number; nutrients: NutrientValues };
    notice: string;
    match?: {
      food_proxies: {
        target: string;
        reference_name: string;
        reason: string;
      }[];
    };
    per_100g: NutrientValues;
    source: { url: string; version: string; [key: string]: unknown };
  };
}
export function calculateFoodServings(
  food: FoodReference,
  count: number,
  options?: {
    confirmedFoodId?: string;
    brand?: string | null;
    market?: string;
  },
):
  | Fallback
  | {
      status: "available" | "partial";
      food_id: string;
      count: number;
      nutrients: NutrientValues;
      source: NonNullable<FoodReference["nutrition"]["source"]>;
    };
export interface NutritionProfile {
  profile_id?: string;
  additional_nutrients?: AdditionalNutrition;
  id: string;
  supersedes?: string;
  version?: string;
  recipe_id: string;
  recipe_blob_sha: string;
  status: "reference";
  review_status: "approved" | "pending";
  basis: "per_100g";
  serving_g?: number;
  per_serving?: { label: string; grams: number; nutrients: NutrientValues };
  method: "usda_direct" | "usda_recipe_estimate" | "recipe_estimate";
  recipe_basis?: "source_recipe" | "standardized_assumptions";
  reference_kind?: "single_food_composition";
  data_version: string;
  is_estimate: boolean;
  estimation_level?: "food_group_proxy";
  scope: string;
  match: Record<string, unknown>;
  per_100g: NutrientValues;
  final_weight?: {
    grams: number;
    is_measured?: boolean;
    [key: string]: unknown;
  };
  source: {
    url: string;
    version: string;
    fdc_ids: number[];
    providers?: string[];
    food_ids?: { provider: "mext" | "krda"; id: string }[];
    [key: string]: unknown;
  };
  details: { path: string; bytes: number; sha256: string };
}
export interface NutritionRecipe {
  artwork_key?: string;
  nutrition_profiles?: NutritionProfile[];
  recipe_id: string;
  name: string;
  status: string;
  review_status:
    "reference_available" | "reviewed_without_reference" | "not_reviewed";
  blocker_code?: string | null;
  next_action?: string | null;
  reasons?: string[];
  evaluated_at?: string | null;
  profile_ids: string[];
  nutrition:
    | (NutritionProfile & { profile_id: string })
    | { status: "unknown"; reason?: string; per_100g: NutrientValues };
}
export interface NutritionIndex {
  schema_version: 1;
  version: string;
  reference_quality?: { food_group_proxy: number; other_available: number };
  profiles: NutritionProfile[];
  recipes: NutritionRecipe[];
  foods?: FoodReference[];
}
export interface Fallback {
  status: "fallback";
  reason: string;
  issue?: string;
  fallback: "USDA";
}
export interface LoadedNutrition {
  status: "available";
  manifestURL: string;
  version: string;
  index: NutritionIndex;
}
export interface FetchOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  format?: "lite" | "full";
}
export function loadNutritionIndex(
  manifestURL: string | URL,
  options?: FetchOptions,
): Promise<LoadedNutrition | Fallback>;
export function findNutritionProfiles(
  loaded: LoadedNutrition | Fallback,
  query?: { recipeId?: string; recipeBlobSha?: string },
):
  | Fallback
  | {
      status: "needs_match_confirmation";
      recipe: NutritionRecipe;
      candidates: NutritionProfile[];
      version: string;
    };
export function calculateNutrition(
  profile: NutritionProfile,
  edibleGrams: number,
  options?: {
    confirmedProfileId?: string;
    acceptStandardRecipe?: boolean;
    acceptAssumedWeight?: boolean;
  },
):
  | Fallback
  | {
      status: "available" | "partial";
      profile_id: string;
      recipe_id: string;
      data_version: string;
      method: NutritionProfile["method"];
      is_estimate: boolean;
      estimation_level?: "food_group_proxy";
      scope: string;
      source: NutritionProfile["source"];
      per_100g: NutrientValues;
      portion: { edible_g: number; nutrients: NutrientValues };
      missing_nutrients: (keyof NutrientValues)[];
      fallback: "USDA" | null;
    };
export function loadNutritionDetails(
  loaded: LoadedNutrition | Fallback,
  profile: NutritionProfile,
  options?: FetchOptions,
): Promise<Fallback | { status: "available"; detail: Record<string, unknown> }>;
