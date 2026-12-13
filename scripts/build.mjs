import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { writeFrontendNotices } from "./frontend-notices.mjs";
import { loadGenerationPrompts } from "./generation-prompts.mjs";
import { loadRecipeContents } from "./recipe-content.mjs";
import { createRuntimeCatalog } from "./runtime-catalog.mjs";
import { createSearchTerms } from "./search-index.mjs";
import { loadNutritionCatalog } from "./nutrition-catalog.mjs";
import { createNutritionLite } from "./nutrition-lite.mjs";
import { loadRecipeSources } from "./recipe-sources.mjs";
import { loadFoodCatalog, FOOD_RULES_VERSION } from "./food-catalog.mjs";
import { buildMealCatalog } from "./meal-catalog.mjs";

export const root = fileURLToPath(new URL("../", import.meta.url));
const readJSON = async (filename) =>
  JSON.parse(await readFile(path.join(root, filename), "utf8"));
const hash = (value) => createHash("sha256").update(value).digest("hex");
const normalize = (name) => name.normalize("NFKC").replace(/\s+/g, "");
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

export function assemble(
  source,
  config,
  variants,
  nutrition,
  prompts = new Map(),
  recipeContents = new Map(),
  nutritionCatalog = null,
  foodCatalog = null,
  nutritionLite = nutritionCatalog
    ? createNutritionLite(nutritionCatalog.index)
    : null,
) {
  const recipes = new Map(source.recipes.map((recipe) => [recipe.id, recipe]));
  const images = new Map(variants.artworks.map((image) => [image.key, image]));
  const keys = new Set(),
    names = new Set(),
    covered = new Map();
  const artworks = config.artworks.map((artwork) => {
    assert(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(artwork.key) && !keys.has(artwork.key),
      "非法或重复 key",
    );
    keys.add(artwork.key);
    for (const name of [artwork.name, ...artwork.aliases]) {
      assert(
        typeof name === "string" &&
          normalize(name) &&
          !names.has(normalize(name)),
        "空名字或别名冲突",
      );
      names.add(normalize(name));
    }
    assert(artwork.recipe_ids.length > 0, "缺少菜谱来源");
    const references = artwork.recipe_ids.map((id) => {
      const recipe = recipes.get(id);
      assert(
        recipe && recipe.category !== "template" && !covered.has(id),
        "菜谱ID缺失或重复覆盖",
      );
      covered.set(id, artwork.key);
      return recipe;
    });
    const image = images.get(artwork.key);
    assert(image?.variants, `缺少衍生图 ${artwork.key}，先运行 Python 压图`);
    const reference = nutrition.entries[artwork.key] ?? {
      status: "unknown",
      basis: null,
      serving_g: null,
      scope: null,
      per_100g: {
        energy_kcal: null,
        protein_g: null,
        carbohydrate_g: null,
        fat_g: null,
      },
      source: null,
    };
    assert(["unknown", "reference"].includes(reference.status), "营养状态错误");
    assert(
      reference.basis === null || reference.basis === "per_100g",
      "当前只支持每100克参考值",
    );
    for (const key of ["energy_kcal", "protein_g", "carbohydrate_g", "fat_g"]) {
      const value = reference.per_100g[key];
      assert(
        value === null || (Number.isFinite(value) && value >= 0),
        "非法营养值",
      );
      if (value !== null)
        assert(
          reference.status === "reference" &&
            reference.basis === "per_100g" &&
            reference.scope &&
            reference.source?.url &&
            reference.source?.version,
          "数值必须有基准、适用范围和来源版本",
        );
      if (reference.status === "unknown") assert(value === null, "未知不能填0");
    }
    const foodReferences =
      foodCatalog?.foods.filter((food) => food.artwork_key === artwork.key) ??
      [];
    const productCards = foodReferences.filter((food) => food.catalog_card);
    return {
      key: artwork.key,
      name: artwork.name,
      aliases: artwork.aliases,
      category: references[0].category,
      ...(references[0].preparation
        ? { preparation: references[0].preparation }
        : {}),
      recipe_ids: artwork.recipe_ids,
      illustration_only: true,
      reference_recipes: references.map(
        ({
          id,
          name,
          category,
          source_url,
          blob_sha,
          origin,
          version,
          entry_type,
          license,
        }) => ({
          id,
          name,
          category,
          url: source_url,
          blob_sha,
          ...(origin === "project" ? { origin, version } : {}),
          ...(entry_type ? { entry_type } : {}),
          ...(license ? { license } : {}),
          details: recipeContents.get(id) ?? null,
        }),
      ),
      nutrition: reference,
      ...(foodReferences.length ? { food_references: foodReferences } : {}),
      ...(productCards.length
        ? {
            product_cards: productCards.map(({ id, name }) => ({
              id,
              name,
              search_terms: createSearchTerms({
                name,
                aliases: [artwork.name, ...artwork.aliases],
                reference_recipes: [],
              }),
            })),
          }
        : {}),
      ...(nutritionCatalog?.byArtwork.has(artwork.key)
        ? { nutrition_profiles: nutritionCatalog.byArtwork.get(artwork.key) }
        : {}),
      generation: prompts.get(artwork.key) ?? null,
      variants: image.variants,
    };
  });
  const catalog = {
    schema_version: 1,
    source: {
      name: source.source,
      commit: source.source_commit,
      url: source.dashboard_url,
      license: source.license,
      license_url: source.license_url,
    },
    image_usage: "菜品示意图，不是用户照片；配方、营养与过敏信息需单独核实。",
    ...(source.additional_sources
      ? { additional_recipe_sources: source.additional_sources }
      : {}),
    ...(nutritionCatalog
      ? {
          nutrition_catalog: {
            schema_version: 1,
            path: "nutrition/index.json",
            version: nutritionCatalog.index.version,
            coverage: nutritionCatalog.index.coverage,
            lite: nutritionLite.descriptor,
          },
        }
      : {}),
    reuse: {
      scope: [
        "independent_artwork",
        "original_code",
        "generation_prompts",
        "original_catalog_content",
      ],
      allowed_users: "anyone",
      free_of_charge: true,
      commercial_use: true,
      modification: true,
      redistribution: true,
      additional_permission_required: false,
      license_path: "licenses/PROJECT-REUSE.txt",
      third_party_notices_path: "THIRD_PARTY_NOTICES.md",
    },
    coverage: {
      artworks: artworks.length,
      recipes: covered.size,
      pending: source.recipes.filter(
        (recipe) => recipe.category !== "template" && !covered.has(recipe.id),
      ).length,
      excluded_templates: source.recipes.filter(
        (recipe) => recipe.category === "template",
      ).length,
    },
    artworks,
    recipes: source.recipes.map(({ id, name, category, source_url }) => ({
      id,
      name,
      category,
      source_url,
      artwork_key: covered.get(id) ?? null,
      status: covered.has(id)
        ? "ready"
        : category === "template"
          ? "excluded"
          : "pending",
    })),
  };
  return {
    schema_version: 1,
    version: hash(JSON.stringify(catalog)).slice(0, 16),
    ...catalog,
  };
}

export async function build({ check = false } = {}) {
  await writeFrontendNotices(root, { check });
  const [source, config, variants, nutrition] = await Promise.all([
    loadRecipeSources(root),
    ...[
      "catalog/illustrations.json",
      "catalog/variants.json",
      "catalog/nutrition.json",
    ].map(readJSON),
  ]);
  const prompts = await loadGenerationPrompts(root);
  const recipeContents = await loadRecipeContents(root, source, config);
  const nutritionCatalog = await loadNutritionCatalog(
    root,
    source,
    config,
    nutrition,
  );
  const foodCatalog = await loadFoodCatalog(
    root,
    nutritionCatalog.index.profiles,
    config.artworks.map((artwork) => ({
      ...artwork,
      variants: variants.artworks.find((v) => v.key === artwork.key)?.variants,
    })),
  );
  if (foodCatalog.foods.length) {
    const { version, ...body } = nutritionCatalog.index;
    const extended = {
      ...body,
      food_rules_version: FOOD_RULES_VERSION,
      food_coverage: foodCatalog.coverage,
      foods: foodCatalog.foods,
      guidance: await readJSON("catalog/nutrition/guidance.json"),
    };
    nutritionCatalog.index = {
      ...extended,
      version: hash(JSON.stringify(extended)).slice(0, 16),
    };
    nutritionCatalog.report += [
      "## 通用与品牌食品（独立食品条目）",
      "",
      `另收录${foodCatalog.coverage.total}个食品条目：${foodCatalog.coverage.generic_reference}个通用参考、${foodCatalog.coverage.generic_proxy_only}个仅提供可选粗估的通用食品、${foodCatalog.coverage.official_label}个品牌官方每份参考、${foodCatalog.coverage.official_data_unavailable}个品牌官方数据待补充。部分关联上方已有食品，不重复计为新增菜谱。`,
      "",
      "| 食品 | 状态 | 基准与限制 |",
      "| --- | --- | --- |",
      ...foodCatalog.foods.map((food) => {
        const status =
          food.nutrition.method === "official_label"
            ? "官方每份参考"
            : food.nutrition.status === "reference"
              ? "USDA通用参考"
              : food.kind === "branded_food"
                ? "官方待补充"
                : "直接参考待补充";
        const fallback = food.fallback ? "；可选通用粗估" : "";
        return `| ${food.name} (${food.id}) | ${status}${fallback} | ${food.nutrition.scope.replaceAll("|", " / ")} |`;
      }),
      "",
      "详见 nutrition/index-lite.json 的 foods 数组。未知份重不生成每100g；同类食品代理仅在显式接受后使用，不能因图片相似自动套用。",
      "",
    ].join("\n");
  }
  const nutritionLite = createNutritionLite(nutritionCatalog.index);
  const manifest = assemble(
    source,
    config,
    variants,
    {
      ...nutrition,
      entries: { ...nutrition.entries, ...nutritionCatalog.defaults },
    },
    prompts,
    recipeContents,
    nutritionCatalog,
    foodCatalog,
    nutritionLite,
  );
  const meals = await buildMealCatalog(
    root,
    await readJSON("catalog/meals.json"),
    nutritionCatalog.index,
    await readJSON("catalog/meal-artwork.json"),
  );
  // Git checkout只需要压缩成品；不依赖未提交的PNG原稿、Python或其他应用仓库。
  const mealArtworks = meals.meals
    .filter((plan) => plan.artwork)
    .map((plan) => ({
      key: `meal-${plan.id}`,
      variants: plan.artwork.variants,
    }));
  for (const artwork of [...manifest.artworks, ...mealArtworks]) {
    for (const size of [256, 512]) {
      const variant = artwork.variants[String(size)];
      const expected = `assets/food-artwork/${artwork.key}.${variant?.sha256?.slice(0, 16)}.${size}.webp`;
      assert(
        variant?.path === expected && /^[a-f0-9]{64}$/.test(variant.sha256),
        "非法图片路径或摘要",
      );
      const data = await readFile(path.join(root, "public", expected));
      assert(
        variant.width === size &&
          variant.height === size &&
          data.length === variant.bytes &&
          data.length <= (size === 256 ? 24 : 64) * 1024 &&
          hash(data) === variant.sha256,
        `图片校验失败 ${expected}`,
      );
    }
  }
  // 来源文本与许可证同时进入公开站点，避免部署产物丢失上游声明。
  const publications = [
    ["src/lib/nutrition-integrity.mjs", "nutrition/nutrition-integrity.mjs"],
    [
      "src/lib/nutrition-integrity.d.mts",
      "nutrition/nutrition-integrity.d.mts",
    ],
    ["src/lib/nutrition-client.mjs", "nutrition/client.js"],
    ["src/lib/nutrition-client.d.mts", "nutrition/client.d.ts"],
    ["src/lib/meal-planner.mjs", "meals/client.js"],
    ["src/lib/meal-planner.d.mts", "meals/client.d.ts"],
    ["LICENSE", "licenses/PROJECT-REUSE.txt"],
    ["THIRD_PARTY_NOTICES.md", "THIRD_PARTY_NOTICES.md"],
    ["catalog/HOWTOCOOK-LICENSE", "licenses/HOWTOCOOK-LICENSE.txt"],
  ];
  for (const [sourcePath, publishedPath] of publications) {
    const sourceText = await readFile(path.join(root, sourcePath), "utf8");
    const target = path.join(root, "public", publishedPath);
    if (check)
      assert(
        (await readFile(target, "utf8")) === sourceText,
        `来源副本过期 ${publishedPath}`,
      );
    else {
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, sourceText);
    }
  }
  const text = JSON.stringify(manifest, null, 2) + "\n";
  const runtime = createRuntimeCatalog(manifest);
  // 先写内容寻址的正文，再更新入口；旧摘要文件保留，已打开的页面仍能读取旧版本。
  const runtimeFiles = [
    ["meals/index.json", JSON.stringify(meals, null, 2) + "\n"],
    ["nutrition/index-lite.json", nutritionLite.text],
    ...nutritionCatalog.files.map(({ path, text }) => [path, text]),
    [
      "nutrition/index.json",
      JSON.stringify(nutritionCatalog.index, null, 2) + "\n",
    ],
    ...runtime.details.map(({ path, text }) => [path, text]),
    ["manifest-lite.json", JSON.stringify(runtime.index) + "\n"],
  ];
  const reportPath = path.join(root, "catalog/NUTRITION_COVERAGE.md");
  if (check)
    assert(
      (await readFile(reportPath, "utf8")) === nutritionCatalog.report,
      "营养覆盖报告过期，请运行 npm run build",
    );
  else await writeFile(reportPath, nutritionCatalog.report);
  for (const [filename, content] of runtimeFiles) {
    const target = path.join(root, "public", filename);
    if (check)
      assert(
        (await readFile(target, "utf8")) === content,
        `运行目录过期 ${filename}，请运行 npm run build`,
      );
    else {
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, content);
    }
  }
  if (check)
    assert(
      (await readFile(path.join(root, "public/manifest.json"), "utf8")) ===
        text,
      "manifest过期，请运行 npm run build",
    );
  else {
    await writeFile(path.join(root, "public/manifest.json"), text);
    const lines = [
      "# 菜谱插画覆盖进度",
      "",
      `插画 ${manifest.coverage.artworks} 张，覆盖 ${manifest.coverage.recipes} 道菜，待生成 ${manifest.coverage.pending} 道。`,
      "",
      "| 菜名 | 分类 | 状态 | 来源 |",
      "| --- | --- | --- | --- |",
      ...manifest.recipes.map(
        (recipe) =>
          `| ${recipe.name.replaceAll("|", "／")} | ${recipe.category} | ${recipe.status} | [源文档](${recipe.source_url}) |`,
      ),
    ];
    await writeFile(
      path.join(root, "catalog/COVERAGE.md"),
      lines.join("\n") + "\n",
    );
  }
  console.log(
    `目录校验通过：${manifest.coverage.artworks}张图，${manifest.coverage.recipes}道菜，${Buffer.byteLength(text)}B JSON；version=${manifest.version}`,
  );
  return manifest;
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await build({ check: process.argv.includes("--check") });
