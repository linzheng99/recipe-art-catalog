import { validateMealDescriptor } from "./meal-integrity.mjs";
import type {
  Artwork,
  Catalog,
  ReferenceRecipe,
  NutritionReference,
} from "./catalog-types";
import { safeExternalURL } from "./catalog-urls";
import { parseFoodReferences } from "./food-reference";
import { validAdditionalNutrition } from "./nutrition-portion";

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
        (nutrition.match.edible_part !== undefined &&
          typeof nutrition.match.edible_part !== "string") ||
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
  if (value.meal_catalog !== undefined) {
    validateMealDescriptor(
      value.meal_catalog,
      record(value.nutrition_catalog)
        ? value.nutrition_catalog.version
        : undefined,
    );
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
    const recipes = parseReferenceRecipes(item.reference_recipes);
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
    const primary = parseNutrition(item.nutrition);
    if (
      primary.recipe_id !== undefined &&
      !recipes.some((r) => r.id === primary.recipe_id)
    )
      throw new Error("Invalid default nutrition recipe");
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
          !recipes.some((recipe) => recipe.id === profile.recipe_id)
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
