import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  readAdditional,
  additionalForProfile,
} from "../scripts/nutrition-additional.mjs";
import { calculateMeal } from "../src/lib/meal-planner.mjs";

test("总糖与添加糖分别提取，缺失、零和单位异常独立处理", () => {
  const snapshot = {
    response: {
      foodNutrients: [
        { nutrient: { id: 1063, unitName: "g" }, amount: 4.66 },
        { nutrient: { id: 1079, unitName: "g" }, amount: 0 },
      ],
    },
  };
  const result = readAdditional(snapshot);
  assert.equal(result.per_100g.total_sugars_g, 4.66);
  assert.equal(result.per_100g.added_sugars_g, null);
  assert.equal(result.per_100g.fiber_g, 0);
  assert.equal(result.per_100g.sodium_mg, null);
  snapshot.response.foodNutrients[0].nutrient.unitName = "mg";
  assert.throws(() => readAdditional(snapshot), /单位/);
});

test("配方额外营养素按可食重量计算，未知逐项传播", () => {
  const record = (sugar, sodium) => ({
    additional_nutrients: {
      per_100g: {
        total_sugars_g: sugar,
        sodium_mg: sodium,
        fiber_g: 0,
        added_sugars_g: null,
        saturated_fat_g: null,
      },
    },
  });
  const result = additionalForProfile([record(4, 10), record(2, null)], {
    ingredients: [{ edible_g: 100 }, { edible_g: 50 }],
    final_edible_g: 200,
  });
  assert.equal(result.recipe_total.total_sugars_g, 5);
  assert.equal(result.per_100g.total_sugars_g, 2.5);
  assert.equal(result.per_100g.sodium_mg, null);
  assert.equal(result.per_100g.fiber_g, 0);
});

test("公开酸奶总糖可读，新搭配结果可重算，旧餐食字段缺失仍为未知", async () => {
  const read = async (p) =>
    JSON.parse(await readFile(new URL(p, import.meta.url)));
  const n = await read("../public/nutrition/index-lite.json");
  const yogurt = n.foods.find((f) => f.id === "food-yogurt-plain-whole");
  assert.equal(
    yogurt.nutrition.additional_nutrients.per_100g.total_sugars_g,
    4.66,
  );
  assert.equal(
    yogurt.nutrition.additional_nutrients.per_100g.added_sugars_g,
    null,
  );
  const catalog = await read("../public/meals/index.json");
  let count = 0;
  for (const plan of catalog.meals)
    for (const variation of plan.variations ?? []) {
      assert.deepEqual(
        calculateMeal(plan, catalog.items, variation.changes),
        variation.default_portion,
      );
      count++;
    }
  assert.equal(count, 4);
  const oldItems = structuredClone(catalog.items);
  for (const item of Object.values(oldItems))
    delete item.nutrients.total_sugars_g;
  assert.equal(
    calculateMeal(catalog.meals[0], oldItems).nutrients.total_sugars_g,
    null,
  );
});
