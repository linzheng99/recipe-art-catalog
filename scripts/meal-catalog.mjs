import path from "node:path";
import {
  calculateMeal,
  mealNutrients,
  allergenLabels,
} from "../src/lib/meal-planner.mjs";
import { readJSON, sha256 } from "./nutrition-usda.mjs";
import { ensure, readFoodSnapshot } from "./nutrition-model.mjs";
import { calculateFoodServings } from "../src/lib/nutrition-client.mjs";

const validKey = (key) =>
  typeof key === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key);
const nonempty = (value) =>
  typeof value === "string" && value.trim().length > 0;
const validNumber = (value) => Number.isFinite(value) && value >= 0;
const roles = [
  "staple",
  "protein",
  "produce",
  "drink",
  "dairy",
  "side",
  "sauce",
  "oil",
];
const methods = [
  "home_recipe",
  "canteen_estimate",
  "takeaway_estimate",
  "packaged_estimate",
  "brand_serving_mix",
];

export async function buildMealCatalog(
  root,
  source,
  nutritionIndex,
  artworkIndex,
) {
  ensure(
    source.schema_version === 1 && source.items && source.meals?.length,
    "餐食源数据格式错误",
  );
  ensure(
    artworkIndex.schema_version === 1 &&
      artworkIndex.artworks &&
      Object.entries(artworkIndex.artworks).every(
        ([id, entry]) =>
          source.meals.some((plan) => plan.id === id) &&
          /^[a-f0-9]{64}$/.test(entry.original_sha256) &&
          entry.variants?.["256"] &&
          entry.variants?.["512"],
      ),
    "整餐插画来源或版本错误",
  );
  const snapshots = new Map();
  async function loadUSDA(id) {
    if (!snapshots.has(id))
      snapshots.set(
        id,
        readJSON(path.join(root, "sources/nutrition/usda", `${id}.json`)),
      );
    return snapshots.get(id);
  }
  async function extraNutrients(id) {
    if (!id) return {};
    const { response } = await loadUSDA(id);
    return Object.fromEntries(
      [
        ["sodium_mg", 1093, "mg"],
        ["fiber_g", 1079, "g"],
      ].map(([key, nutrientID, unit]) => {
        const rows = response.foodNutrients
          .filter((row) => (row.nutrient?.id ?? row.nutrientId) === nutrientID)
          .map((row) => ({
            amount: row.amount ?? row.value,
            unit: row.nutrient?.unitName ?? row.unitName,
          }))
          .filter((row) => row.amount != null);
        ensure(
          rows.every(
            (row) =>
              validNumber(row.amount) &&
              row.unit.toLowerCase() === unit &&
              row.amount === rows[0].amount,
          ),
          `额外营养素单位、数值或重复记录错误 ${id} ${key}`,
        );
        return [key, rows[0]?.amount ?? null];
      }),
    );
  }
  async function mextNutrients(id) {
    const { response: row } = await readJSON(
      path.join(root, "sources/nutrition/mext", `${id}.json`),
    );
    ensure(
      row.header_cells.S === "FIB-" &&
        row.header_cells.X === "NA" &&
        row.header_units.M.includes(" g ") &&
        row.header_units.X.includes(" mg "),
      `日本成分表额外营养素列或单位错误 ${id}`,
    );
    return Object.fromEntries(
      [
        ["sodium_mg", "X"],
        ["fiber_g", "S"],
      ].map(([key, column]) => {
        const text = String(row.cells[column] ?? "").trim();
        if (["", "-", "Tr", "(Tr)"].includes(text)) return [key, null];
        const value = Number(text.replace(/^\((.+)\)$/, "$1"));
        ensure(validNumber(value), `日本成分表额外营养素数值错误 ${id}`);
        return [key, value];
      }),
    );
  }
  const items = {};
  for (const [id, row] of Object.entries(source.items)) {
    ensure(
      validKey(id) && Object.keys(row.source).length === 1,
      `餐食组成来源错误 ${id}`,
    );
    ensure(
      Array.isArray(row.ingredients) &&
        row.ingredients.every(nonempty) &&
        Array.isArray(row.contains) &&
        row.contains.every((allergen) =>
          Object.hasOwn(allergenLabels, allergen),
        ) &&
        ["listed", "unknown"].includes(row.ingredient_status) &&
        (row.ingredient_status !== "listed" || row.ingredients.length > 0),
      `配料审核状态错误 ${id}`,
    );
    const { recipe_id, food_id, fdc_id } = row.source;
    let name,
      scope,
      basis,
      evidence,
      provenance,
      values,
      extra,
      servingGrams = null,
      servingLabel,
      artworkKey;
    if (recipe_id) {
      const recipe = nutritionIndex.recipes.find(
        (entry) => entry.recipe_id === recipe_id,
      );
      const n = recipe?.nutrition;
      ensure(
        n?.status === "reference" &&
          n.review_status === "approved" &&
          n.basis === "per_100g" &&
          !n.estimation_level &&
          ["cooked", "ready_to_eat", "raw"].includes(n.match.state),
        `餐食需要已审核的适用配方 ${id}`,
      );
      ({ scope, basis, source: evidence, per_100g: values } = n);
      provenance = {
        kind: "recipe",
        recipe_id,
        profile_id: n.profile_id,
        match: n.match,
      };
      ({ name, artwork_key: artworkKey } = recipe);
      if (n.method === "usda_direct" && n.source.fdc_ids.length === 1)
        extra = await extraNutrients(n.source.fdc_ids[0]);
      const [external] = n.source.food_ids ?? [];
      if (
        n.reference_kind === "single_food_composition" &&
        n.source.food_ids?.length === 1 &&
        external?.provider === "mext"
      )
        extra = await mextNutrients(external.id);
    } else if (food_id) {
      const food = nutritionIndex.foods?.find((entry) => entry.id === food_id);
      const official = calculateFoodServings(food, 1, {
        confirmedFoodId: food_id,
        brand: food?.brand,
        market: food?.market,
      });
      ensure(
        official.status === "available",
        `餐食需要核对品牌、市场及官方规格 ${id}`,
      );
      const n = food.nutrition;
      ({ name, artwork_key: artworkKey } = food);
      ({ scope, basis, source: evidence } = n);
      values = n.per_serving.nutrients;
      ({ grams: servingGrams, label: servingLabel } = n.per_serving);
      provenance = {
        kind: "brand_official",
        food_id,
        brand: food.brand,
        market: food.market,
      };
    } else {
      ensure(
        Number.isSafeInteger(fdc_id) &&
          fdc_id > 0 &&
          nonempty(row.name) &&
          nonempty(row.scope) &&
          ["ingredient", "packaged_reference"].includes(row.kind),
        `餐食原料来源错误 ${id}`,
      );
      const snapshot = await loadUSDA(fdc_id);
      const { response } = snapshot;
      ensure(
        response.dataType !== "Branded",
        `品牌快照须通过独立食品审核 ${id}`,
      );
      const food = readFoodSnapshot(snapshot, { fdc_id, ...row.fdc_evidence });
      ({ name, scope } = row);
      evidence = food.source;
      values = food.per_100g;
      extra = await extraNutrients(fdc_id);
      basis = "per_100g";
      provenance = { kind: row.kind, fdc_id };
    }
    const nutrients = Object.fromEntries(
      mealNutrients.map((key) => [
        key,
        (extra ?? {})[key] ?? values[key] ?? null,
      ]),
    );
    ensure(
      nutrients.energy_kcal !== null &&
        Object.values(nutrients).every(
          (value) => value === null || validNumber(value),
        ),
      `餐食组成营养数据错误 ${id}`,
    );
    items[id] = {
      name,
      scope,
      unit: basis === "per_100g" ? "g" : "serving",
      nutrients,
      serving_g: servingGrams,
      ...(servingLabel ? { serving_label: servingLabel } : {}),
      ...(artworkKey ? { artwork_key: artworkKey } : {}),
      ingredients: row.ingredients,
      contains: row.contains,
      ingredient_status: row.ingredient_status,
      source: evidence,
      reference: provenance,
    };
  }
  const seen = new Set();
  const meals = source.meals.map((plan) => {
    ensure(
      validKey(plan.id) &&
        !seen.has(plan.id) &&
        Object.hasOwn(source.scenes, plan.scene) &&
        methods.includes(plan.method) &&
        ["none", "microwave", "stove"].includes(plan.heat) &&
        Number.isSafeInteger(plan.prep_minutes) &&
        plan.prep_minutes > 0 &&
        [plan.name, plan.channel, plan.member_note].every(nonempty) &&
        Array.isArray(plan.slots) &&
        plan.slots.length >= 3,
      `餐食模板错误 ${plan.id}`,
    );
    seen.add(plan.id);
    const slots = new Set();
    for (const slot of plan.slots) {
      ensure(
        validKey(slot.id) &&
          !slots.has(slot.id) &&
          roles.includes(slot.role) &&
          typeof slot.optional === "boolean" &&
          Array.isArray(slot.alternatives),
        `餐食组成格式错误 ${plan.id}`,
      );
      slots.add(slot.id);
      const choices = [slot, ...slot.alternatives];
      ensure(
        new Set(choices.map((choice) => choice.item_id)).size ===
          choices.length &&
          choices.every((choice) => Object.hasOwn(items, choice.item_id)),
        `未知或重复替换 ${plan.id}`,
      );
      for (const choice of choices)
        calculateMeal(plan, items, { [slot.id]: choice });
    }
    ensure(
      plan.slots.some((slot) => slot.role === "staple") &&
        plan.slots.some((slot) => slot.role === "protein"),
      `缺少主食或蛋白质食物 ${plan.id}`,
    );
    const artwork = artworkIndex.artworks[plan.id];
    return {
      ...plan,
      ...(artwork ? { artwork: { variants: artwork.variants } } : {}),
      default_portion: calculateMeal(plan, items),
    };
  });
  const body = {
    schema_version: 1,
    nutrition_version: nutritionIndex.version,
    scenes: source.scenes,
    items,
    meals,
  };
  return { ...body, version: sha256(JSON.stringify(body)).slice(0, 16) };
}
