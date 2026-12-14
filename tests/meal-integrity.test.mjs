import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import {
  decodeMealCatalog,
  validateMealDescriptor,
} from "../src/lib/meal-integrity.mjs";

const read = (path) => readFile(new URL("../public/" + path, import.meta.url));
const bytes = await read("meals/index.json");
const descriptor = JSON.parse(await read("meals/descriptor.json"));
const version = descriptor.nutrition_version;
const hash = (data) => createHash("sha256").update(data).digest("hex");

test("完整、轻量与独立整餐入口指向同一组字节，旧入口也验证版本", async () => {
  for (const file of ["manifest.json", "manifest-lite.json"]) {
    const manifest = JSON.parse(await read(file));
    assert.deepEqual(manifest.meal_catalog, descriptor);
    validateMealDescriptor(descriptor, manifest.nutrition_catalog.version);
  }
  assert.deepEqual(
    await decodeMealCatalog(bytes, descriptor, version),
    await decodeMealCatalog(bytes),
  );
  await assert.rejects(
    decodeMealCatalog(bytes, descriptor, "0000000000000000"),
    /nutrition_version/,
  );
  await assert.rejects(
    decodeMealCatalog(
      bytes,
      { ...descriptor, version: "0000000000000000" },
      version,
    ),
    /version/,
  );
  await assert.rejects(
    decodeMealCatalog(
      bytes,
      { ...descriptor, sha256: "0".repeat(64) },
      version,
    ),
    /sha256/,
  );
  await assert.rejects(
    decodeMealCatalog(bytes, { ...descriptor, path: "../index.json" }, version),
    /path/,
  );
  const legacy = JSON.parse(bytes);
  legacy.meals[0].name += "v2";
  await assert.rejects(
    decodeMealCatalog(Buffer.from(JSON.stringify(legacy))),
    /version/,
  );
});

test("重算传输摘要和内容版本后仍拒绝非法单位、替换、份量、变体与来源", async () => {
  for (const [change, field] of [
    [(_, items) => (items.oats.unit = "ml"), /oats.unit/],
    [(_, items) => (items.oats.source.version = ""), /oats.source/],
    [(_, items) => (items["mcd-burger"].serving_g = 0), /serving_g/],
    [(m) => (m.slots[0].amount = 0), /amount/],
    [
      (m) => m.slots[0].alternatives.push({ item_id: "missing", amount: 10 }),
      /item_id/,
    ],
    [
      (m) =>
        m.slots[0].alternatives.push({
          item_id: m.slots[0].item_id,
          amount: 50,
        }),
      /item_id/,
    ],
    [(m) => (m.slots[1].id = m.slots[0].id), /slots/],
    [(m) => m.default_portion.nutrients.energy_kcal++, /energy_kcal/],
    [(m) => m.default_portion.grams++, /grams/],
    [(m) => (m.variations[0].changes.protein.item_id = "rice"), /variations/],
    [(m) => (m.variations[0].changes.protein.unit = "ml"), /protein.unit/],
    [(m) => m.variations[0].default_portion.grams++, /grams/],
    [(m) => m.variations.push(m.variations[0]), /variations/],
    [(m) => (m.artwork.variants["512"].path = "../bad"), /artwork/],
  ]) {
    const { version: old, ...body } = JSON.parse(bytes);
    change(body.meals[0], body.items);
    const next = hash(JSON.stringify(body)).slice(0, 16);
    const edited = Buffer.from(JSON.stringify({ ...body, version: next }));
    await assert.rejects(
      decodeMealCatalog(
        edited,
        {
          ...descriptor,
          version: next,
          bytes: edited.length,
          sha256: hash(edited),
        },
        version,
      ),
      field,
    );
  }
});
