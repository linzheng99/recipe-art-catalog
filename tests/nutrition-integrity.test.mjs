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
