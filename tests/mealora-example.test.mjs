import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import {
  calculateFoodServings,
  calculateNutrition,
  findNutritionProfiles,
  loadNutritionIndex,
} from "../public/nutrition/client.js";

const base = "https://example.test/repo/";
const read = (path) =>
  readFile(new URL("../examples/mealora/" + path, import.meta.url));
const manifest = JSON.parse(await read("manifest-lite.json"));
const bytes = await read(manifest.nutrition_catalog.lite.path);

async function load(edit) {
  const copy = structuredClone(manifest);
  let payload = bytes;
  if (edit) {
    const index = JSON.parse(bytes);
    edit(index);
    payload = Buffer.from(JSON.stringify(index) + "\n");
    Object.assign(copy.nutrition_catalog.lite, {
      bytes: payload.length,
      sha256: createHash("sha256").update(payload).digest("hex"),
    });
  }
  const calls = [];
  const result = await loadNutritionIndex(base + "manifest-lite.json", {
    fetchImpl: async (url) => {
      calls.push(String(url));
      return calls.length === 1 ? Response.json(copy) : new Response(payload);
    },
  });
  assert.deepEqual(calls, [
    base + "manifest-lite.json",
    base + "nutrition/index-lite.json",
  ]);
  return result;
}
const loaded = await load();
assert.equal(loaded.status, "available");
const byRecipe = (recipeId) => findNutritionProfiles(loaded, { recipeId });

test("多吃法按 ID 和适用范围匹配，不能选列表首项", () => {
  const soup = byRecipe("catalog-lean-pork-meatball-soup");
  assert.equal(soup.status, "needs_match_confirmation");
  assert.equal(soup.recipe.nutrition.status, "unknown");
  const choices = new Map(soup.candidates.map((p) => [p.id, p]));
  const broth = choices.get("lean-pork-meatball-soup-with-broth-v1");
  const solids = choices.get("lean-pork-meatball-soup-meatballs-only-v1");
  assert.match(broth.match.edible_part, /清汤/);
  assert.match(solids.scope, /不加葱盐汤/);
  assert.deepEqual(
    [broth.per_serving.grams, solids.per_serving.grams],
    [435, 165],
  );
  assert.equal(
    calculateNutrition(solids, 100).reason,
    "independent_match_not_confirmed",
  );
});

test("同图不同配方按 recipe_id 分开，缺少参考时保留 null", () => {
  const egg = manifest.artworks.find((a) => a.key === "steamed-egg");
  const recipes = egg.recipe_ids.map((id) => byRecipe(id).recipe);
  assert.equal(recipes.length, 2);
  assert.notEqual(
    recipes[0].nutrition.profile_id,
    recipes[1].nutrition.profile_id,
  );
  assert.notEqual(
    recipes[0].nutrition.per_100g.energy_kcal,
    recipes[1].nutrition.per_100g.energy_kcal,
  );
  const duck = loaded.index.recipes.find(
    (r) => r.recipe_id === "catalog-roasted-duck-leg",
  );
  assert.equal(duck.nutrition.per_100g.energy_kcal, null);
  assert.equal(byRecipe(duck.recipe_id).reason, "missing_evidence");
});

test("同类估算须核实替代项、标准配方和非实测重量，旧方案不得复用", () => {
  const fish = byRecipe("howtocook-eb849be42cbb");
  const profile = fish.candidates.find(
    (p) => p.id === fish.recipe.nutrition.profile_id,
  );
  assert.equal(profile.estimation_level, "food_group_proxy");
  assert.ok(
    profile.match.food_proxies.every(
      (p) => p.target && p.reference_name && p.reason,
    ),
  );
  const options = { confirmedProfileId: profile.id };
  assert.equal(
    calculateNutrition(profile, 150, options).reason,
    "standard_recipe_not_accepted",
  );
  options.acceptStandardRecipe = true;
  assert.equal(
    calculateNutrition(profile, 150, options).reason,
    "assumed_finished_weight_not_accepted",
  );
  options.acceptAssumedWeight = true;
  assert.equal(
    calculateNutrition(profile, 150, options).estimation_level,
    "food_group_proxy",
  );
  options.confirmedProfileId = "family-eb849be42cbb-v1";
  assert.equal(calculateNutrition(profile, 150, options).status, "fallback");
});

test("官方每份和每 100 毫升分别计算，克重未知，明确的零仍为零", () => {
  const food = (id) => loaded.index.foods.find((f) => f.id === id);
  const burger = food("food-mcd-cn-42-1");
  const soda = food("food-sprite-hk-no-sugar");
  const confirmed = (f) => ({
    confirmedFoodId: f.id,
    brand: f.brand,
    market: f.market,
  });
  for (const f of [burger, soda]) {
    assert.equal(f.nutrition.per_serving.grams, null);
    assert.equal(f.nutrition.per_100g.energy_kcal, null);
  }
  assert.equal(
    calculateFoodServings(burger, 2, { ...confirmed(burger), market: "HK" })
      .status,
    "fallback",
  );
  assert.equal(
    calculateFoodServings(burger, 2, confirmed(burger)).nutrients.energy_kcal,
    496,
  );
  const ml = soda.nutrition.per_serving.milliliters;
  assert.equal(ml, 100);
  assert.equal(
    calculateFoodServings(soda, 330 / ml, confirmed(soda)).nutrients
      .energy_kcal,
    0,
  );
});

test("字节数与 SHA-256 有效时，断链和版本错配仍回退", async () => {
  const broken = await load((index) => {
    const soup = index.recipes.find(
      (r) => r.recipe_id === "catalog-lean-pork-meatball-soup",
    );
    soup.profile_ids[0] = "retired-id";
  });
  assert.equal(broken.status, "fallback");
  assert.match(broken.issue, /catalog-lean-pork-meatball-soup.*retired-id/);
  const stale = await load((index) => (index.version = "0000000000000000"));
  assert.equal(stale.status, "fallback");
  assert.match(stale.issue, /version/);
});
