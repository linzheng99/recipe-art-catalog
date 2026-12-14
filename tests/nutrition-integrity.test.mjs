import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { loadNutritionIndex } from "../src/lib/nutrition-client.mjs";
const read = async (path) =>
  JSON.parse(await readFile(new URL("../public/" + path, import.meta.url)));
const base = "https://example.test/recipe-art-catalog/";
async function load(format, change, loader = loadNutritionIndex) {
  const manifest = await read("manifest-lite.json");
  const descriptor = manifest.nutrition_catalog;
  const path = format === "lite" ? descriptor.lite.path : descriptor.path;
  const index = await read(path);
  change(index);
  const bytes = Buffer.from(JSON.stringify(index) + "\n");
  if (format === "lite")
    Object.assign(descriptor.lite, {
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
  const calls = [];
  const result = await loader(base + "manifest-lite.json", {
    format,
    fetchImpl: async (url) => {
      calls.push(String(url));
      return calls.length === 1 ? Response.json(manifest) : new Response(bytes);
    },
  });
  assert.deepEqual(calls, [base + "manifest-lite.json", base + path]);
  return result;
}
for (const format of ["full", "lite"])
  test(format + " 有效传输字节中的失效引用须定位到菜谱和方案", async () => {
    let recipe;
    const result = await load(format, (index) => {
      const row = index.recipes.find((r) => r.profile_ids.length > 1);
      recipe = row.recipe_id;
      row.profile_ids[0] = "missing-id";
    });
    assert.equal(result.status, "fallback");
    assert.equal(result.reason, "invalid_or_mixed_version");
    assert.ok(
      result.issue.includes(recipe) && result.issue.includes("missing-id"),
    );
  });

test("公开入口真实导入，旧完整索引允许保留未引用的历史方案", async () => {
  const client = await import("../public/nutrition/client.js");
  const loaded = await load(
    "full",
    (index) => {
      index.profiles.push({
        ...index.profiles[0],
        id: "retired",
        review_status: "withdrawn",
      });
    },
    client.loadNutritionIndex,
  );
  assert.equal(loaded.status, "available");
  const recipeId = loaded.index.profiles.at(-1).recipe_id;
  assert.ok(
    client
      .findNutritionProfiles(loaded, { recipeId })
      .candidates.every((p) => p.id !== "retired"),
  );
  assert.equal(
    (await load("lite", () => {}, client.loadNutritionIndex)).status,
    "available",
  );
});

for (const format of ["full", "lite"])
  test(format + " 拒绝重复、未审核、跨菜谱、错配默认和异常无默认", async () => {
    for (const corrupt of [
      (r) => r.profile_ids.push(r.profile_ids[0]),
      (r) => (r.nutrition.recipe_id = "alien"),
      (r) => (r.nutrition.profile_id = "wrong"),
      (r) => (r.nutrition.review_status = "pending"),
      (_, index) =>
        (index.recipes.find(
          (r) => !r.profile_ids.length,
        ).nutrition.per_100g.energy_kcal = 0),
      (_, index) => (index.recipes[1] = index.recipes[0]),
    ]) {
      const result = await load(format, (index) =>
        corrupt(
          index.recipes.find((r) => r.nutrition.profile_id),
          index,
        ),
      );
      assert.equal(result.status, "fallback");
      assert.ok(result.issue);
    }
  });
test("声明了损坏的 lite 时绝不改取完整入口", async () => {
  const manifest = await read("manifest-lite.json");
  manifest.nutrition_catalog.lite = null;
  let calls = 0;
  const result = await loadNutritionIndex(base + "manifest-lite.json", {
    fetchImpl: async () => {
      calls++;
      return Response.json(manifest);
    },
  });
  assert.equal(result.status, "fallback");
  assert.equal(calls, 1);
});

test("轻量客户端沿用 v1 默认摘要，保留 profile_id 且无需复制第二份", async () => {
  const loaded = await load("lite", () => {});
  assert.equal(loaded.status, "available");
  const profiles = new Map(loaded.index.profiles.map((p) => [p.id, p]));
  for (const { nutrition } of loaded.index.recipes) {
    if (nutrition.status !== "reference") continue;
    const restored = profiles.get(nutrition.profile_id);
    assert.equal(restored.profile_id, nutrition.profile_id);
    assert.equal(restored, nutrition);
  }
});

test("轻量索引重算摘要后仍校验必需字段、计量口径和来源", async () => {
  for (const [field, mutate] of [
    ["source.version", (p) => delete p.source.version],
    ["scope", (p) => (p.scope = "")],
    ["basis", (p) => (p.basis = "per_serving")],
    ["per_100g.fat_g", (p) => (p.per_100g.fat_g = -1)],
    ["per_serving.grams", (p) => (p.per_serving.grams = null)],
    ["details.bytes", (p) => (p.details.bytes = 0)],
  ]) {
    let id;
    const loaded = await load("lite", (index) => {
      const profile = index.recipes.find(
        (r) => r.nutrition.per_serving,
      ).nutrition;
      id = profile.id;
      mutate(profile);
    });
    assert.equal(loaded.status, "fallback");
    assert.ok(loaded.issue.includes(id) && loaded.issue.includes(field), field);
  }
});
