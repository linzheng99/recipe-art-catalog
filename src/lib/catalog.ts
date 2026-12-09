import { siteURL } from "@/lib/site-navigation";
import type {
  FoodReference,
  NutritionProfile as PublishedNutritionProfile,
  AdditionalNutrition,
} from "./nutrition-client.mjs";
import { parseFoodReferences } from "./food-reference";
import { validAdditionalNutrition } from "./nutrition-portion";

export const categories: Record<string, string> = {
  meat_dish: "家常荤菜",
  vegetable_dish: "清爽素菜",
  aquatic: "水产海鲜",
  fruit: "水果",
  simple_vegetables: "简做蔬菜",
  breakfast: "早餐",
  staple: "主食",
  nuts: "坚果",
  dessert: "甜点",
  drink: "饮品",
  condiment: "调味",
  soup: "汤羹",
  "semi-finished": "半成品",
};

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
  match?: {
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

export function galleryCards(artworks: Artwork[]): GalleryCard[] {
  return artworks.flatMap<GalleryCard>((artwork) =>
    artwork.product_cards?.length
      ? artwork.product_cards.map((card) => ({
          ...artwork,
          key: card.id,
          name: card.name,
          aliases: artwork.aliases,
          search_terms: card.search_terms,
          difficulty: [],
          product: { artwork, card },
        }))
      : [artwork],
  );
}

export interface Catalog {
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

export const normalize = (text: string) =>
  text.normalize("NFKC").replace(/\s+/g, "").toLowerCase();

export function matchesCategory(item: Artwork, category: string) {
  if (category !== "simple_vegetables")
    return category === "all" || item.category === category;
  return (
    item.category === "vegetable_dish" &&
    (item.preparation !== undefined || /^(清水煮|白灼|清蒸)/.test(item.name))
  );
}

export function hasServingMeal(item: Artwork) {
  return item.category !== "drink" && item.nutrition.per_serving != null;
}

export function filterArtworks<T extends Artwork>(
  artworks: T[],
  query: string,
  category: string,
  difficulty = "all",
) {
  const term = normalize(query);
  const tokens = query.normalize("NFKC").trim().split(/\s+/).map(normalize);
  return artworks
    .filter((item) => {
      const names = [
        item.name,
        ...item.aliases,
        ...(item.search_terms ?? []),
      ].map(normalize);
      const levels =
        item.difficulty ??
        item.reference_recipes.flatMap((recipe) => {
          const stars = recipe.details?.difficulty;
          return stars && /^★{1,5}$/.test(stars) ? [stars.length] : [];
        });
      return (
        matchesCategory(item, category) &&
        (difficulty === "all" || levels.includes(Number(difficulty))) &&
        (names.some((name) => name.includes(term)) ||
          tokens.every((token) => names.some((name) => name.includes(token))))
      );
    })
    .sort((a, b) => {
      // 完整菜名或别称优先，其余结果保留原目录顺序。
      const exact = (item: Artwork) =>
        [item.name, ...item.aliases].some((name) => normalize(name) === term);
      return Number(exact(b)) - Number(exact(a));
    });
}

export function getManifestURL() {
  return siteURL("manifest.json");
}

export function getCatalogURL() {
  return siteURL("manifest-lite.json");
}

export function imageURL(
  item: Artwork,
  size: "256" | "512",
  manifestURL = getManifestURL(),
) {
  const variant = item.variants?.[size];
  if (
    !variant ||
    !/^assets\/food-artwork\/[a-z0-9-]+\.[a-f0-9]{16}\.(256|512)\.webp$/.test(
      variant.path,
    )
  ) {
    throw new Error("Invalid image path");
  }
  return new URL(variant.path, manifestURL).href;
}

export function safeExternalURL(value: string | undefined, hostname?: string) {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" && (!hostname || url.hostname === hostname)
      ? url.href
      : null;
  } catch {
    return null;
  }
}

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export function parseReferenceRecipes(value: unknown): ReferenceRecipe[] {
  if (
    !Array.isArray(value) ||
    !value.every(
      (recipe) =>
        record(recipe) &&
        typeof recipe.id === "string" &&
        typeof recipe.name === "string" &&
        typeof recipe.url === "string",
    )
  )
    throw new Error("Invalid source");
  for (const recipe of value) {
    if (recipe.entry_type !== undefined && recipe.entry_type !== "generic_food")
      throw new Error("Invalid entry type");
    if (
      recipe.license !== undefined &&
      (recipe.license !== "CC-BY-SA-4.0" ||
        !safeExternalURL(recipe.url as string, "en.wikibooks.org"))
    )
      throw new Error("Invalid recipe license");
    if (
      recipe.origin !== undefined &&
      (recipe.origin !== "project" || typeof recipe.version !== "string")
    )
      throw new Error("Invalid recipe origin");
    const details = recipe.details;
    if (
      details !== undefined &&
      details !== null &&
      (!record(details) ||
        typeof details.introduction !== "string" ||
        (details.difficulty !== null &&
          typeof details.difficulty !== "string") ||
        !Array.isArray(details.sections) ||
        !details.sections.every(
          (section) =>
            record(section) &&
            typeof section.heading === "string" &&
            typeof section.markdown === "string",
        ))
    )
      throw new Error("Invalid recipe content");
  }
  return value as ReferenceRecipe[];
}

export function parseRecipeDescriptor(
  value: unknown,
  key: string,
): NonNullable<Artwork["recipe_details"]> {
  if (
    !record(value) ||
    typeof value.sha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(value.sha256) ||
    value.path !==
      `assets/recipe-details/${key}.${value.sha256.slice(0, 16)}.json` ||
    !Number.isSafeInteger(value.bytes) ||
    (value.bytes as number) <= 0
  )
    throw new Error("Invalid recipe descriptor");
  return value as NonNullable<Artwork["recipe_details"]>;
}

export function parseNutrition(nutrition: unknown): NutritionReference {
  if (record(nutrition)) {
    if (!validAdditionalNutrition(nutrition.additional_nutrients))
      throw new Error("Invalid additional nutrients");
    if (
      nutrition.final_weight !== undefined &&
      (!record(nutrition.final_weight) ||
        typeof nutrition.final_weight.grams !== "number" ||
        !Number.isFinite(nutrition.final_weight.grams) ||
        nutrition.final_weight.grams <= 0)
    )
      throw new Error("Invalid nutrition final weight");
    if (
      nutrition.match !== undefined &&
      (!record(nutrition.match) ||
        (nutrition.match.brand !== undefined &&
          nutrition.match.brand !== null &&
          typeof nutrition.match.brand !== "string") ||
        (nutrition.match.food_proxies !== undefined &&
          (!Array.isArray(nutrition.match.food_proxies) ||
            !nutrition.match.food_proxies.every(
              (p) =>
                record(p) &&
                typeof p.target === "string" &&
                typeof p.reference_name === "string",
            ))))
    )
      throw new Error("Invalid nutrition match");
  }
  if (
    record(nutrition) &&
    nutrition.method !== undefined &&
    !["usda_direct", "usda_recipe_estimate", "recipe_estimate"].includes(
      String(nutrition.method),
    )
  )
    throw new Error("Invalid nutrition method");
  if (
    !record(nutrition) ||
    !["unknown", "reference"].includes(String(nutrition.status)) ||
    !record(nutrition.per_100g) ||
    (nutrition.basis !== null && nutrition.basis !== "per_100g") ||
    (nutrition.scope !== null && typeof nutrition.scope !== "string")
  )
    throw new Error("Invalid nutrition");
  const serving = nutrition.per_serving;
  if (
    serving !== undefined &&
    (!record(serving) ||
      typeof serving.label !== "string" ||
      typeof serving.grams !== "number" ||
      !Number.isFinite(serving.grams) ||
      serving.grams <= 0 ||
      nutrition.serving_g !== serving.grams ||
      nutrition.status !== "reference" ||
      !record(serving.nutrients))
  )
    throw new Error("Invalid nutrition serving");
  const servingValues = record(serving) ? serving.nutrients : undefined;
  for (const field of ["energy_kcal", "protein_g", "carbohydrate_g", "fat_g"]) {
    const number = nutrition.per_100g[field];
    if (
      number !== null &&
      (typeof number !== "number" ||
        !Number.isFinite(number) ||
        number < 0 ||
        nutrition.status !== "reference" ||
        nutrition.basis !== "per_100g" ||
        !nutrition.scope ||
        !record(nutrition.source) ||
        !safeExternalURL(String(nutrition.source.url)) ||
        typeof nutrition.source.version !== "string")
    )
      throw new Error("Invalid nutrition reference");
    if (record(servingValues)) {
      const total = servingValues[field];
      if (
        number === null
          ? total !== null
          : typeof total !== "number" || !Number.isFinite(total) || total < 0
      )
        throw new Error("Invalid serving nutrient");
    }
  }
  if (
    nutrition.source !== null &&
    (!record(nutrition.source) ||
      typeof nutrition.source.url !== "string" ||
      typeof nutrition.source.version !== "string")
  )
    throw new Error("Invalid nutrition source");
  if (
    record(nutrition) &&
    nutrition.review_status !== undefined &&
    !["approved", "pending"].includes(String(nutrition.review_status))
  )
    throw new Error("Invalid nutrition review");
  if (
    record(nutrition) &&
    nutrition.profile_id !== undefined &&
    (typeof nutrition.profile_id !== "string" ||
      !/^[a-z0-9-]+$/.test(nutrition.profile_id))
  )
    throw new Error("Invalid nutrition profile ID");
  return nutrition as unknown as NutritionReference;
}

export function parseCatalog(value: unknown): Catalog {
  if (
    !record(value) ||
    value.schema_version !== 1 ||
    typeof value.version !== "string" ||
    !Array.isArray(value.artworks) ||
    !record(value.coverage)
  ) {
    throw new Error("Unsupported catalog");
  }
  for (const field of [
    "artworks",
    "recipes",
    "pending",
    "excluded_templates",
  ]) {
    const count = value.coverage[field];
    if (!Number.isSafeInteger(count) || (count as number) < 0)
      throw new Error("Invalid coverage");
  }
  const keys = new Set<string>();
  // 原始 JSON 是不可信的运行时数据；完整校验后再交给组件，避免详情点击时才崩溃。
  for (const item of value.artworks) {
    if (
      !record(item) ||
      typeof item.key !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.key) ||
      keys.has(item.key) ||
      typeof item.name !== "string" ||
      !Array.isArray(item.aliases) ||
      !item.aliases.every((name) => typeof name === "string") ||
      typeof item.category !== "string" ||
      (item.preparation !== undefined &&
        item.preparation !== "boiled" &&
        item.preparation !== "blanched" &&
        item.preparation !== "steamed") ||
      !record(item.variants) ||
      !Array.isArray(item.reference_recipes)
    ) {
      throw new Error("Invalid artwork");
    }
    keys.add(item.key);
    const generation = item.generation;
    // 兼容尚未包含新增字段的 schema=1 目录；有记录时须保证可显示和复制。
    if (generation !== undefined && generation !== null) {
      if (
        !record(generation) ||
        typeof generation.prompt !== "string" ||
        !generation.prompt.trim() ||
        typeof generation.tool !== "string" ||
        typeof generation.style_reference !== "string" ||
        typeof generation.source_file !== "string" ||
        (generation.correction !== null &&
          (!record(generation.correction) ||
            typeof generation.correction.prompt !== "string" ||
            !generation.correction.prompt.trim() ||
            typeof generation.correction.reason !== "string"))
      )
        throw new Error("Invalid generation prompt");
    }
    for (const size of ["256", "512"] as const) {
      const variant = item.variants[size];
      if (
        !record(variant) ||
        typeof variant.sha256 !== "string" ||
        !/^[a-f0-9]{64}$/.test(variant.sha256) ||
        variant.path !==
          `assets/food-artwork/${item.key}.${variant.sha256.slice(0, 16)}.${size}.webp` ||
        variant.width !== Number(size) ||
        variant.height !== Number(size) ||
        !Number.isSafeInteger(variant.bytes) ||
        (variant.bytes as number) <= 0
      )
        throw new Error("Invalid variant");
    }
    parseReferenceRecipes(item.reference_recipes);
    if (
      item.food_count !== undefined &&
      (!Number.isSafeInteger(item.food_count) ||
        (item.food_count as number) <= 0)
    )
      throw new Error("Invalid food count");
    if (
      item.food_ids !== undefined &&
      (!Array.isArray(item.food_ids) ||
        item.food_ids.some(
          (id) => typeof id !== "string" || !/^food-[a-z0-9-]+$/.test(id),
        ) ||
        new Set(item.food_ids).size !== item.food_ids.length)
    )
      throw new Error("Invalid food IDs");
    if (item.food_references !== undefined)
      parseFoodReferences(
        item.food_references,
        item.key,
        item.food_ids as string[] | undefined,
      );
    if (
      item.product_cards !== undefined &&
      (!Array.isArray(item.product_cards) ||
        item.product_cards.length === 0 ||
        item.product_cards.length >
          (Array.isArray(item.food_references)
            ? item.food_references.length
            : Number(item.food_count ?? 0)) ||
        item.product_cards.some(
          (card) =>
            !record(card) ||
            typeof card.id !== "string" ||
            !/^food-[a-z0-9-]+$/.test(card.id) ||
            keys.has(card.id) ||
            typeof card.name !== "string" ||
            !card.name.trim() ||
            (Array.isArray(item.food_references) &&
              !item.food_references.some(
                (food) => food.id === card.id && food.name === card.name,
              )) ||
            !Array.isArray(card.search_terms) ||
            card.search_terms.some(
              (term) => typeof term !== "string" || !term.trim(),
            ),
        ) ||
        new Set(item.product_cards.map((card) => card.id)).size !==
          item.product_cards.length)
    )
      throw new Error("Invalid product cards");
    if (Array.isArray(item.product_cards))
      for (const card of item.product_cards) keys.add(card.id);
    if (
      item.search_terms !== undefined &&
      (!Array.isArray(item.search_terms) ||
        item.search_terms.some(
          (term) => typeof term !== "string" || !term.trim(),
        ))
    )
      throw new Error("Invalid search terms");
    if (
      item.difficulty !== undefined &&
      (!Array.isArray(item.difficulty) ||
        item.difficulty.some(
          (level) => !Number.isInteger(level) || level < 1 || level > 5,
        ))
    )
      throw new Error("Invalid difficulty");
    if (item.recipe_details !== undefined)
      parseRecipeDescriptor(item.recipe_details, item.key);
    parseNutrition(item.nutrition);
    if (item.nutrition_profiles !== undefined) {
      if (!Array.isArray(item.nutrition_profiles))
        throw new Error("Invalid nutrition profiles");
      const profileIDs = new Set<string>();
      for (const profile of item.nutrition_profiles) {
        if (
          !record(profile) ||
          typeof profile.id !== "string" ||
          !/^[a-z0-9-]+$/.test(profile.id) ||
          profileIDs.has(profile.id) ||
          !["approved", "pending"].includes(String(profile.review_status)) ||
          !parseReferenceRecipes(item.reference_recipes).some(
            (recipe) => recipe.id === profile.recipe_id,
          )
        )
          throw new Error("Invalid nutrition profile mapping");
        profileIDs.add(profile.id);
        parseNutrition(profile);
      }
    }
  }
  if (value.coverage.artworks !== value.artworks.length)
    throw new Error("Coverage mismatch");
  return value as unknown as Catalog;
}
