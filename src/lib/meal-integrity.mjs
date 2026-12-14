import { checkDocumentBytes } from "./catalog-limits.mjs";
import {
  allergenLabels,
  calculateMeal,
  mealNutrients,
  validMealAmount,
} from "./meal-planner.mjs";

const record = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const text = (v) => typeof v === "string" && v.trim().length > 0;
const key = (v) => text(v) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const version = (v) => text(v) && /^[a-f0-9]{16}$/.test(v);
const https = (v) =>
  text(v) && URL.canParse(v) && new URL(v).protocol === "https:";
function check(ok, path) {
  if (!ok) throw new Error("餐食目录校验失败 " + path);
}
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

export function validateMealDescriptor(d, nutritionVersion) {
  check(record(d) && d.path === "meals/index.json", "meal_catalog.path");
  check(version(d.version), "meal_catalog.version");
  check(
    version(d.nutrition_version) && d.nutrition_version === nutritionVersion,
    "meal_catalog.nutrition_version",
  );
  checkDocumentBytes(d.path, d.bytes);
  check(/^[a-f0-9]{64}$/.test(d.sha256), "meal_catalog.bytes/sha256");
}

function checkItem(id, item) {
  const path = "items." + id;
  check(key(id) && record(item) && text(item.name) && text(item.scope), path);
  check(
    Array.isArray(item.ingredients) &&
      item.ingredients.every(text) &&
      Array.isArray(item.contains) &&
      item.contains.every((a) => Object.hasOwn(allergenLabels, a)) &&
      ["listed", "unknown"].includes(item.ingredient_status) &&
      (item.ingredient_status !== "listed" || item.ingredients.length > 0),
    path + ".ingredients",
  );
  check(
    record(item.source) &&
      https(item.source.url) &&
      text(item.source.name) &&
      text(item.source.version),
    path + ".source",
  );
  const ref = item.reference;
  check(record(ref), path + ".reference");
  switch (ref.kind) {
    case "recipe":
      check(
        key(ref.recipe_id) && key(ref.profile_id) && record(ref.match),
        path + ".reference.profile_id",
      );
      break;
    case "brand_official":
      check(
        text(ref.brand) &&
          text(ref.market) &&
          key(ref.food_id) &&
          text(item.serving_label),
        path + ".reference.brand",
      );
      break;
    case "generic_food":
      check(key(ref.food_id), path + ".reference.food_id");
      break;
    case "ingredient":
    case "packaged_reference":
      check(
        Number.isSafeInteger(ref.fdc_id) &&
          ref.fdc_id > 0 &&
          ref.fdc_id === item.source.fdc_id,
        path + ".reference.fdc_id",
      );
      break;
    default:
      check(false, path + ".reference.kind");
  }
  check(
    item.unit === (ref.kind === "brand_official" ? "serving" : "g") &&
      (item.serving_g === null ||
        (item.unit === "serving" &&
          Number.isFinite(item.serving_g) &&
          item.serving_g > 0)),
    path + ".unit/serving_g",
  );
  for (const field of mealNutrients) {
    const value = item.nutrients?.[field];
    check(
      (value === null && field !== "energy_kcal") ||
        (Number.isFinite(value) && value >= 0),
      path + ".nutrients." + field,
    );
  }
}

function checkArtwork(plan) {
  if (plan.artwork === undefined) return;
  for (const size of [256, 512]) {
    const image = plan.artwork?.variants?.[size];
    check(
      record(image) &&
        image.width === size &&
        image.height === size &&
        Number.isSafeInteger(image.bytes) &&
        image.bytes > 0 &&
        image.bytes <= (size === 256 ? 24 : 64) * 1024 &&
        /^[a-f0-9]{64}$/.test(image.sha256) &&
        image.path ===
          `assets/food-artwork/meal-${plan.id}.${image.sha256.slice(0, 16)}.${size}.webp`,
      plan.id + ".artwork." + size,
    );
  }
}

function checkSlots(plan, items) {
  const slots = new Map();
  check(
    Array.isArray(plan.slots) && plan.slots.length >= 3,
    plan.id + ".slots",
  );
  for (const slot of plan.slots) {
    const path = plan.id + ".slots." + slot?.id;
    check(
      key(slot?.id) &&
        !slots.has(slot.id) &&
        roles.includes(slot.role) &&
        typeof slot.optional === "boolean" &&
        Array.isArray(slot.alternatives),
      path,
    );
    const choices = new Set();
    for (const choice of [slot, ...slot.alternatives]) {
      const id = choice?.item_id;
      check(
        key(id) && Object.hasOwn(items, id) && !choices.has(id),
        path + ".item_id " + id,
      );
      const unit = items[id].unit;
      check(
        (choice.unit === undefined || choice.unit === unit) &&
          validMealAmount(unit, choice.amount, slot.optional),
        path + "." + id + ".amount/unit",
      );
      choices.add(id);
    }
    slots.set(slot.id, choices);
  }
  for (const role of ["staple", "protein"])
    check(
      plan.slots.some((s) => s.role === role),
      plan.id + ".slots." + role,
    );
  return slots;
}

function checkPortion(actual, expected, path) {
  check(actual?.grams === expected.grams, path + ".grams");
  for (const field of mealNutrients)
    check(
      actual.nutrients?.[field] === expected.nutrients[field] &&
        (expected.nutrients[field] === null ||
          Number.isFinite(expected.nutrients[field])),
      path + ".nutrients." + field,
    );
  const a = actual.allergens,
    b = expected.allergens;
  check(
    a?.ingredient_status === b.ingredient_status &&
      a.cross_contact === b.cross_contact &&
      JSON.stringify(a.contains) === JSON.stringify(b.contains),
    path + ".allergens",
  );
}

function checkPlans({ meals, scenes, items }) {
  const ids = new Set();
  for (const plan of meals) {
    check(
      key(plan?.id) &&
        !ids.has(plan.id) &&
        key(plan.scene) &&
        Object.hasOwn(scenes, plan.scene) &&
        methods.includes(plan.method) &&
        ["none", "microwave", "stove"].includes(plan.heat) &&
        Number.isSafeInteger(plan.prep_minutes) &&
        plan.prep_minutes > 0 &&
        [plan.name, plan.channel, plan.member_note].every(text),
      "meals." + plan?.id,
    );
    ids.add(plan.id);
    checkArtwork(plan);
    const slots = checkSlots(plan, items);
    checkPortion(
      plan.default_portion,
      calculateMeal(plan, items),
      plan.id + ".default_portion",
    );
    const variants = new Set();
    check(
      plan.variations === undefined || Array.isArray(plan.variations),
      plan.id + ".variations",
    );
    for (const v of plan.variations ?? []) {
      const path = plan.id + ".variations." + v?.id;
      check(
        key(v?.id) && !variants.has(v.id) && text(v.name) && record(v.changes),
        path,
      );
      variants.add(v.id);
      for (const [slot, c] of Object.entries(v.changes)) {
        check(
          slots.has(slot) &&
            record(c) &&
            (Object.hasOwn(c, "amount") || Object.hasOwn(c, "item_id")) &&
            (c.item_id === undefined || slots.get(slot).has(c.item_id)) &&
            (c.amount === undefined || Number.isFinite(c.amount)),
          path + "." + slot,
        );
      }
      checkPortion(
        v.default_portion,
        calculateMeal(plan, items, v.changes),
        path + ".default_portion",
      );
    }
  }
}
export function validateMealCatalog(data, nutritionVersion) {
  check(
    record(data) && data.schema_version === 1 && version(data.version),
    "schema_version/version",
  );
  check(
    version(data.nutrition_version) &&
      (nutritionVersion === undefined ||
        data.nutrition_version === nutritionVersion),
    "nutrition_version",
  );
  check(
    record(data.scenes) &&
      Object.entries(data.scenes).every(
        ([id, label]) => key(id) && text(label),
      ) &&
      record(data.items) &&
      Array.isArray(data.meals) &&
      data.meals.length > 0,
    "scenes/items/meals",
  );
  if (data.guidance !== undefined)
    check(
      Array.isArray(data.guidance?.references) &&
        data.guidance.references.every(
          (r) =>
            key(r?.id) &&
            https(r.url) &&
            [r.title, r.version, r.use].every(text),
        ),
      "guidance.references",
    );
  for (const [id, item] of Object.entries(data.items)) checkItem(id, item);
  checkPlans(data);
  return data;
}

async function digest(bytes) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}

export async function decodeMealCatalog(bytes, descriptor, nutritionVersion) {
  checkDocumentBytes("meals/index.json", bytes.byteLength);
  if (descriptor !== undefined) {
    validateMealDescriptor(descriptor, nutritionVersion);
    check(
      bytes.byteLength === descriptor.bytes &&
        (await digest(bytes)) === descriptor.sha256,
      "meals/index.json bytes/sha256",
    );
  }
  const data = validateMealCatalog(
    JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
    nutritionVersion,
  );
  const { version, ...body } = data;
  const hash = await digest(new TextEncoder().encode(JSON.stringify(body)));
  check(
    version === hash.slice(0, 16) &&
      (!descriptor || version === descriptor.version),
    "meals/index.json version",
  );
  return data;
}
