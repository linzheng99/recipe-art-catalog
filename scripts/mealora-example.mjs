import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { createNutritionLite } from "./nutrition-lite.mjs";
import { validateNutritionLinks } from "../src/lib/nutrition-integrity.mjs";

const recipeIds = [
  "catalog-lean-pork-meatball-soup",
  "howtocook-b13f782654bf",
  "howtocook-afbed0895578",
  "catalog-roasted-duck-leg",
  "howtocook-eb849be42cbb",
];
const foodIds = ["food-mcd-cn-42-1", "food-sprite-hk-no-sugar"];
const version = (body) =>
  createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 16);
const pick = (row, keys) =>
  Object.fromEntries(
    keys.filter((key) => Object.hasOwn(row, key)).map((key) => [key, row[key]]),
  );

// 样例保留匹配限制、计量口径和追溯字段。新增公开字段不自动进入测试包。
const fields = [
  "id",
  "profile_id",
  "recipe_id",
  "recipe_blob_sha",
  "data_version",
  "status",
  "review_status",
  "method",
  "basis",
  "scope",
  "match",
  "per_100g",
  "per_serving",
  "serving_g",
  "source",
  "recipe_basis",
  "final_weight",
  "estimation_level",
  "is_estimate",
  "requires_independent_match",
  "details",
  "reason",
];

export function mealoraExample(index) {
  const byId = validateNutritionLinks(index);
  const recipes = index.recipes
    .filter((r) => recipeIds.includes(r.recipe_id))
    .map((row) => {
      if (
        !["reference_available", "reviewed_without_reference"].includes(
          row.review_status,
        )
      )
        throw new Error("样例菜谱尚未审核 " + row.recipe_id);
      return {
        ...pick(row, [
          "recipe_id",
          "artwork_key",
          "name",
          "status",
          "review_status",
          "profile_ids",
        ]),
        nutrition: pick(row.nutrition, fields),
      };
    });
  const profiles = recipes.flatMap((row) =>
    row.profile_ids.map((id) => pick(byId.get(id), fields)),
  );
  const foods = index.foods
    .filter((f) => foodIds.includes(f.id))
    .map((food) => {
      if (
        food.nutrition.review_status !== "approved" ||
        food.nutrition.method !== "official_label"
      )
        throw new Error("样例食品缺少已审核的标签 " + food.id);
      return {
        ...pick(food, ["id", "name", "brand", "market", "kind", "artwork_key"]),
        nutrition: pick(food.nutrition, fields),
      };
    });
  if (recipes.length !== recipeIds.length || foods.length !== foodIds.length)
    throw new Error("样例引用已失效，请复核已发布条目");
  const body = { schema_version: 1, recipes, profiles, foods };
  // 版本只由样例本身决定，不复用生产目录的缓存身份。
  const lite = createNutritionLite({ ...body, version: version(body) });
  const manifest = {
    schema_version: 1,
    nutrition_catalog: {
      schema_version: 1,
      version: lite.document.version,
      path: "nutrition/index.json",
      lite: lite.descriptor,
    },
    artworks: Array.from(
      Map.groupBy(recipes, (row) => row.artwork_key),
      ([key, rows]) => ({
        key,
        recipe_ids: rows.map((row) => row.recipe_id),
        reference_recipes: rows.map((row) => ({
          id: row.recipe_id,
          name: row.name,
        })),
      }),
    ),
  };
  return new Map([
    [lite.descriptor.path, lite.text],
    [
      "manifest-lite.json",
      JSON.stringify({ ...manifest, version: version(manifest) }) + "\n",
    ],
  ]);
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const dir = new URL("../examples/mealora/", import.meta.url);
  const index = JSON.parse(
    await readFile(new URL("../public/nutrition/index.json", import.meta.url)),
  );
  await mkdir(new URL("nutrition/", dir), { recursive: true });
  for (const [name, text] of mealoraExample(index)) {
    await writeFile(new URL(name, dir), text);
    console.log(name, Buffer.byteLength(text), "B");
  }
}
