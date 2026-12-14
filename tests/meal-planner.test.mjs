import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { calculateMeal, matchesMeal } from "../src/lib/meal-planner.mjs";

const read = async (file) =>
  JSON.parse(await readFile(new URL(file, import.meta.url), "utf8"));
const catalog = await read("../public/meals/index.json");
const index = await read("../public/nutrition/index-lite.json");
const { meals, items } = catalog;

test("每套整餐均关联两种规格的独立插画，摘要和预算一致", async () => {
  const paths = new Set();
  for (const plan of meals) {
    for (const size of [256, 512]) {
      const variant = plan.artwork.variants[size];
      const data = await readFile(
        new URL(`../public/${variant.path}`, import.meta.url),
      );
      assert.equal(
        variant.path,
        `assets/food-artwork/meal-${plan.id}.${variant.sha256.slice(0, 16)}.${size}.webp`,
      );
      assert.deepEqual(
        [variant.width, variant.height, variant.bytes],
        [size, size, data.length],
      );
      assert.equal(
        createHash("sha256").update(data).digest("hex"),
        variant.sha256,
      );
      assert.ok(data.length <= (size === 256 ? 24 : 64) * 1024);
      assert.ok(!paths.has(variant.path));
      paths.add(variant.path);
    }
  }
});

test("五个场景均有可重算餐食，来源和品牌规格与营养索引一致", () => {
  assert.equal(catalog.schema_version, 1);
  assert.equal(catalog.nutrition_version, index.version);
  assert.equal(meals.length, 23);
  for (const scene of Object.keys(catalog.scenes))
    assert.equal(
      meals.filter((meal) => meal.scene === scene).length,
      { "weekday-breakfast": 6, "quick-dinner": 8 }[scene] ?? 3,
    );
  for (const plan of meals)
    assert.deepEqual(calculateMeal(plan, items), plan.default_portion);

  const branded = items["mcd-burger"];
  const source = index.foods.find(
    (food) => food.id === branded.reference.food_id,
  );
  assert.equal(branded.reference.market, "CN-mainland");
  assert.equal(branded.unit, "serving");
  assert.equal(branded.serving_g, null);
  assert.equal(
    branded.nutrients.energy_kcal,
    source.nutrition.per_serving.nutrients.energy_kcal,
  );
  const combo = meals.find((plan) => plan.id === "delivery-mcd-burger-nuggets");
  assert.equal(calculateMeal(combo, items).grams, null);
  assert.equal(calculateMeal(combo, items).nutrients.sodium_mg, null);
  assert.throws(
    () => calculateMeal(combo, items, { staple: { amount: 0.5 } }),
    /份数/,
  );
});

test("熟小米按熟重换算，省略核桃时不再计入坚果营养和过敏原", () => {
  const breakfast = meals.find(
    (plan) => plan.id === "meal-millet-walnut-yogurt",
  );
  assert.equal(items["cooked-millet"].reference.fdc_id, 168871);
  assert.equal(items["cooked-millet"].nutrients.energy_kcal, 119);
  assert.equal(items["plain-walnuts"].reference.fdc_id, 170187);
  const defaultPortion = breakfast.default_portion;
  assert.deepEqual(defaultPortion.allergens.contains, ["milk", "tree_nut"]);
  const withoutWalnuts = calculateMeal(breakfast, items, {
    nuts: { amount: 0 },
  });
  assert.equal(withoutWalnuts.grams, defaultPortion.grams - 10);
  assert.equal(
    withoutWalnuts.nutrients.energy_kcal,
    Number(
      (
        defaultPortion.nutrients.energy_kcal -
        items["plain-walnuts"].nutrients.energy_kcal / 10
      ).toFixed(6),
    ),
  );
  assert.deepEqual(withoutWalnuts.allergens.contains, ["milk"]);
  assert.equal(withoutWalnuts.allergens.cross_contact, "unknown");

  const dinner = meals.find(
    (plan) => plan.id === "meal-sweet-potato-chicken-spinach",
  );
  assert.equal(dinner.default_portion.grams, 430);
  const withMillet = calculateMeal(dinner, items, {
    staple: { item_id: "cooked-millet" },
  });
  assert.equal(withMillet.grams, 420);
  assert.notEqual(
    withMillet.nutrients.energy_kcal,
    dinner.default_portion.nutrients.energy_kcal,
  );
});

test("换玉米、加鸡胸和去酱逐项计算，半份按比例缩放", () => {
  const plan = meals.find((entry) => entry.id === "canteen-chicken-rice");
  const changes = {
    staple: { item_id: "corn" },
    protein: { amount: 150 },
    sauce: { amount: 0 },
  };
  const result = calculateMeal(plan, items, changes);
  assert.equal(result.grams, 420);
  assert.equal(result.nutrients.energy_kcal, 400.3);
  assert.equal(
    result.nutrients.sodium_mg,
    Number(
      (
        items.corn.nutrients.sodium_mg * 1.3 +
        items.chicken.nutrients.sodium_mg * 1.5 +
        items.broccoli.nutrients.sodium_mg * 1.4
      ).toFixed(6),
    ),
  );
  assert.equal(calculateMeal(plan, items, changes, 0.5).grams, 210);
  assert.equal(
    calculateMeal(plan, items, changes, 0.5).nutrients.energy_kcal,
    200.15,
  );
  assert.deepEqual(result.allergens.contains, []);
  assert.equal(result.allergens.ingredient_status, "unknown");
  assert.equal(result.allergens.cross_contact, "unknown");
  assert.equal(
    matchesMeal(plan, result, { excludeDeclaredAllergen: "milk" }),
    false,
  );
  assert.equal(
    matchesMeal(plan, result, { maxMinutes: 6, minProtein: 40 }),
    true,
  );
  assert.throws(
    () => calculateMeal(plan, items, { staple: { item_id: "oil" } }),
    /替换/,
  );
  assert.throws(
    () => calculateMeal(plan, items, { protein: { amount: 0 } }),
    /份数/,
  );
});

test("替换量只接受所选食物的计量单位，省略时沿用该食物的单位", () => {
  const plan = meals.find((entry) => entry.id === "canteen-chicken-rice");
  const change = (unit) => ({ staple: { item_id: "corn", amount: 130, unit } });
  assert.deepEqual(
    calculateMeal(plan, items, change("g")),
    calculateMeal(plan, items, change(undefined)),
  );
  for (const unit of ["serving", "ml", null]) {
    assert.throws(
      () => calculateMeal(plan, items, change(unit)),
      /canteen-chicken-rice.*staple.unit/,
    );
  }
});

test("筛选排除配料待核对条目，保留已识别过敏原与钠纤维的独立未知", () => {
  const plan = meals.find((entry) => entry.id === "quick-tofu-edamame-rice");
  const result = calculateMeal(plan, items, { sauce: { amount: 0 } });
  assert.deepEqual(result.allergens.contains, ["soy"]);
  assert.equal(
    matchesMeal(plan, result, { excludeDeclaredAllergen: "soy" }),
    false,
  );
  assert.equal(
    matchesMeal(plan, result, { excludeDeclaredAllergen: "milk" }),
    true,
  );
  assert.equal(items["sweet-potato"].nutrients.fiber_g, 2.3);
  assert.equal(items["canned-tuna"].reference.kind, "packaged_reference");
  assert.equal(
    meals.some((meal) => meal.default_portion.nutrients.fiber_g !== null),
    true,
  );
});
