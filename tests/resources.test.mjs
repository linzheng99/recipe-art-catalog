import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

test("目录入口与营养、配餐、全量目录的发布字节和版本一致", async () => {
  const read = (path) =>
    readFile(new URL("../public/" + path, import.meta.url));
  async function verified({ path, bytes, sha256 }) {
    const data = await read(path);
    assert.equal(data.length, bytes, path);
    assert.equal(createHash("sha256").update(data).digest("hex"), sha256, path);
    return JSON.parse(data);
  }
  const lite = await verified(
    JSON.parse(await read("manifest-lite.integrity.json")),
  );
  const { resources, versions } = lite;
  const docs = {};
  for (const [key, descriptor] of Object.entries(resources))
    docs[key] = await verified(descriptor);
  assert.equal(versions.catalog, lite.version);
  assert.equal(versions.catalog, docs.manifest.version);
  assert.equal(versions.nutrition, docs.nutrition.version);
  assert.equal(versions.nutrition, docs.nutrition_lite.version);
  assert.equal(versions.nutrition, docs.meals.nutrition_version);
  assert.equal(versions.meals, docs.meals.version);
  assert.deepEqual(lite.meal_catalog, docs.meal_descriptor);
  assert.deepEqual(lite.nutrition_catalog.lite, resources.nutrition_lite);
});
