import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  compileFoodCatalog,
  loadFoodCatalog,
} from "../scripts/food-catalog.mjs";
import {
  syncBrandSnapshot,
  extractMcDonaldsSnapshot,
} from "../scripts/nutrition-brands.mjs";
import { readJSON, sha256 } from "../scripts/nutrition-usda.mjs";
import { calculateFoodServings } from "../src/lib/nutrition-client.mjs";

const root = path.resolve(import.meta.dirname, "..");
const load = (p) => readJSON(path.join(root, p));
const document = await load("catalog/nutrition/foods.json");
const manifest = await load("public/manifest.json");
const index = await load("public/nutrition/index.json");
const snapshots = new Map([
  [170698, await load("sources/nutrition/usda/170698.json")],
  [
    "mcdonalds-cn-20261106",
    await load("sources/nutrition/restaurant/mcdonalds-cn-20261106.json"),
  ],
  [
    "sprite-hk-20261116",
    await load("sources/nutrition/restaurant/sprite-hk-20261116.json"),
  ],
]);
const options = {
  profiles: index.profiles,
  artworks: manifest.artworks,
  snapshots,
};

test("通用与品牌分开生成，重跑无重复，轻重JSON均包含食品及图片映射", async () => {
  const first = compileFoodCatalog(document, options);
  assert.deepEqual(first, compileFoodCatalog(document, options));
  assert.deepEqual(
    first,
    await loadFoodCatalog(root, index.profiles, manifest.artworks),
  );
  assert.deepEqual(first.coverage, {
    total: 15,
    generic_reference: 4,
    official_label: 9,
    official_data_unavailable: 2,
  });
  assert.deepEqual(first.foods, index.foods);
  const lite = await load("public/nutrition/index-lite.json");
  assert.deepEqual(lite.foods, index.foods);
  for (const food of first.foods) {
    const artwork = manifest.artworks.find((a) => a.key === food.artwork_key);
    assert.equal(food.images["256"], artwork.variants["256"].path);
    assert.equal(food.images["512"], artwork.variants["512"].path);
    assert.ok(artwork.food_references.some((f) => f.id === food.id));
  }
  for (const [id, fdc, kcal] of [
    ["beef-burger", 170694, 263],
    ["crispy-chicken-burger", 170318, 276],
    ["chicken-nuggets", 170718, 307],
  ]) {
    const p = index.recipes.find(
      (r) => r.recipe_id === `catalog-${id}`,
    ).nutrition;
    assert.deepEqual(p.source.fdc_ids, [fdc]);
    assert.equal(p.per_100g.energy_kcal, kcal);
    assert.equal(p.match.brand, null);
  }
  const previous = JSON.parse(
    execFileSync("git", ["show", "HEAD:public/nutrition/index.json"], {
      cwd: root,
      maxBuffer: 16 * 1024 * 1024,
    }),
  );
  for (const row of previous.recipes)
    assert.deepEqual(
      index.recipes.find((r) => r.recipe_id === row.recipe_id),
      row,
    );
});

test("品牌按官方每份独立换算，未知份重不冒充每100g，确认品牌地区规格后才能计算", () => {
  const food = index.foods.find((f) => f.id === "food-mcd-cn-42-1");
  assert.deepEqual(food.nutrition.per_serving.nutrients, {
    energy_kcal: 248,
    protein_g: 13,
    carbohydrate_g: 29,
    fat_g: 8,
  });
  assert.equal(food.nutrition.per_serving.grams, null);
  assert.ok(Object.values(food.nutrition.per_100g).every((v) => v === null));
  const confirm = {
    confirmedFoodId: food.id,
    brand: food.brand,
    market: food.market,
  };
  assert.deepEqual(calculateFoodServings(food, 2, confirm).nutrients, {
    energy_kcal: 496,
    protein_g: 26,
    carbohydrate_g: 58,
    fat_g: 16,
  });
  assert.equal(calculateFoodServings(food, 1).status, "fallback");
  assert.equal(
    calculateFoodServings(food, 1, { ...confirm, market: "US" }).status,
    "fallback",
  );
  assert.equal(
    calculateFoodServings(food, 1, {
      ...confirm,
      confirmedFoodId: "food-mcd-cn-21-12",
    }).status,
    "fallback",
  );
  for (const count of [0, -1, NaN, Infinity])
    assert.throws(() => calculateFoodServings(food, count, confirm), /份数/);
  assert.equal(
    calculateFoodServings(food, Number.MAX_VALUE, confirm).reason,
    "calculation_overflow",
  );
  const partial = structuredClone(food);
  partial.nutrition.per_serving.nutrients.fat_g = null;
  const result = calculateFoodServings(partial, 2, confirm);
  assert.equal(result.status, "partial");
  assert.equal(result.nutrients.fat_g, null);
  assert.equal(result.nutrients.protein_g, 26);
});

test("肯德基官方未知与可选代理估算分开，不套用麦当劳或美国同名产品", () => {
  for (const food of index.foods.filter((f) => f.brand === "KFC 肯德基")) {
    assert.equal(food.nutrition.status, "unknown");
    assert.equal(food.nutrition.source, null);
    assert.equal(food.nutrition.per_serving, null);
    assert.ok(Object.values(food.nutrition.per_100g).every((v) => v === null));
    assert.equal(food.fallback.requires_explicit_acceptance, true);
    assert.equal(food.fallback.estimation_level, "food_group_proxy");
    assert.equal(food.fallback.match.food_proxies[0].target, food.name);
    assert.deepEqual(
      food.fallback.per_100g,
      index.foods.find((f) => f.id === food.fallback_food_id).nutrition
        .per_100g,
    );
    assert.equal(
      calculateFoodServings(food, 1, {
        confirmedFoodId: food.id,
        brand: food.brand,
        market: food.market,
      }).status,
      "fallback",
    );
  }
});

test("品牌缓存、单位字段映射、产品规格、重复ID及跨类代理均须核验", () => {
  const bad = structuredClone(document);
  bad.foods.push(bad.foods[0]);
  assert.throws(() => compileFoodCatalog(bad, options), /ID重复/);
  const wrongType = structuredClone(document);
  wrongType.foods.find((f) => f.id === "food-mcd-cn-42-1").source.type_id =
    "12";
  assert.throws(() => compileFoodCatalog(wrongType, options), /规格映射/);
  const cross = structuredClone(document);
  cross.foods.find(
    (f) => f.id === "food-kfc-cn-spicy-chicken-burger",
  ).fallback_food_id = "food-french-fries";
  assert.throws(() => compileFoodCatalog(cross, options), /同类通用食品/);
  const corrupted = structuredClone(snapshots);
  corrupted.get("mcdonalds-cn-20261106").response.product_types[
    "1"
  ].nutrition[1] = "0";
  assert.throws(
    () => compileFoodCatalog(document, { ...options, snapshots: corrupted }),
    /摘要/,
  );
  for (const value of ["", "NaN", "-1"]) {
    const inputs = structuredClone(document),
      records = structuredClone(snapshots);
    const snapshot = records.get("mcdonalds-cn-20261106");
    snapshot.response.product_types["1"].nutrition[2] = value;
    snapshot.raw_sha256 = sha256(JSON.stringify(snapshot.response));
    inputs.foods
      .filter((f) => f.source?.snapshot === "mcdonalds-cn-20261106")
      .forEach((f) => (f.source.snapshot_sha256 = snapshot.raw_sha256));
    assert.throws(
      () => compileFoodCatalog(inputs, { ...options, snapshots: records }),
      /不能默认0/,
    );
  }
  const inputs = structuredClone(document),
    records = structuredClone(snapshots);
  const snapshot = records.get("mcdonalds-cn-20261106");
  snapshot.response.product_types["1"].nutrition[2] = null;
  snapshot.raw_sha256 = sha256(JSON.stringify(snapshot.response));
  inputs.foods
    .filter((f) => f.source?.snapshot === "mcdonalds-cn-20261106")
    .forEach((f) => (f.source.snapshot_sha256 = snapshot.raw_sha256));
  const result = compileFoodCatalog(inputs, { ...options, snapshots: records });
  assert.equal(
    result.foods.find((f) => f.id === "food-mcd-cn-42-1").nutrition.per_serving
      .nutrients.protein_g,
    null,
  );
});

test("雪碧官方参考保留毫升基准和地区，普通与无糖规格各自计算", () => {
  const food = index.foods.find(
    (item) => item.id === "food-sprite-hk-original",
  );
  const serving = food.nutrition.per_serving;
  assert.equal(serving.milliliters, 100);
  assert.equal(serving.grams, null);
  assert.ok(Object.values(food.nutrition.per_100g).every((v) => v === null));
  const selection = {
    confirmedFoodId: food.id,
    brand: food.brand,
    market: "HK",
  };
  const result = calculateFoodServings(
    food,
    330 / serving.milliliters,
    selection,
  );
  assert.ok(Math.abs(result.nutrients.energy_kcal - 115.5) < 1e-8);
  assert.equal(
    calculateFoodServings(food, 3.3, { ...selection, market: "CN-mainland" })
      .status,
    "fallback",
  );
  const zero = index.foods.find(
    (item) => item.id === "food-sprite-hk-no-sugar",
  );
  assert.equal(zero.nutrition.per_serving.nutrients.energy_kcal, 0);
  const wrongRegion = structuredClone(document);
  wrongRegion.foods.find((item) => item.id === food.id).market = "CN-mainland";
  assert.throws(() => compileFoodCatalog(wrongRegion, options), /地区/);
});

test("同步复用原始快照且失败不覆盖，网页布局变化不自动发布候选", async () => {
  const snapshot = snapshots.get("mcdonalds-cn-20261106");
  const root = await mkdtemp(path.join(os.tmpdir(), "brand-food-test-"));
  try {
    const dir = path.join(root, "sources/nutrition/restaurant");
    await mkdir(dir, { recursive: true });
    const file = path.join(dir, "mcdonalds-cn-test.json");
    const before = JSON.stringify(snapshot);
    await writeFile(file, before);
    let calls = 0;
    const failed = async () => {
      calls++;
      return new Response("not found", { status: 404 });
    };
    assert.equal(
      (
        await syncBrandSnapshot("mcdonalds-cn-test", {
          root,
          fetchImpl: failed,
        })
      ).status,
      "cached_unchanged",
    );
    assert.equal(calls, 0);
    await assert.rejects(
      () => syncBrandSnapshot("mcdonalds-cn-new", { root, fetchImpl: failed }),
      /HTTP 404/,
    );
    assert.equal(await readFile(file, "utf8"), before);
    assert.throws(() => extractMcDonaldsSnapshot("var raw_data = {};"), /布局/);
    const raw = {
      Product: Object.fromEntries(
        snapshot.response.products.map((p) => [p.id, p]),
      ),
      ProductType: snapshot.response.product_types,
    };
    const html = `更新时间为2025年4月\nvar raw_data = ${JSON.stringify(raw)};\nparseFloat(kj) / 4.184; Math.round(kcal)`;
    assert.equal(
      extractMcDonaldsSnapshot(html, snapshot.retrieved_at).raw_sha256,
      snapshot.raw_sha256,
    );
    await assert.rejects(
      () =>
        syncBrandSnapshot("mcdonalds-cn-invalid", {
          root,
          fetchImpl: async () => new Response("changed layout"),
        }),
      /布局/,
    );
    await assert.rejects(
      () => readFile(path.join(dir, "mcdonalds-cn-invalid.json")),
      /ENOENT/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
