import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { loadRecipeSources } from "../scripts/recipe-sources.mjs";
import { loadRecipeContents } from "../scripts/recipe-content.mjs";
import { root } from "../scripts/build.mjs";
import { validateProfile } from "../scripts/nutrition-model.mjs";
import { calculateNutrition } from "../src/lib/nutrition-client.mjs";

const json = async (file) =>
  JSON.parse(await readFile(path.join(root, file), "utf8"));

test("隆江猪脚饭按熟食净重及食用料汁计算，单份克数公开且不能为非法值", async () => {
  const catalog = await json("public/nutrition/index-lite.json");
  const p = catalog.recipes.find(
    (r) => r.recipe_id === "catalog-longjiang-pork-rice",
  ).nutrition;
  assert.equal(p.serving_g, 510);
  assert.equal(p.method, "recipe_estimate");
  const detail = await json(`public/${p.details.path}`);
  const ingredients = detail.calculation.ingredients;
  assert.equal(detail.calculation.final_edible_g, 1020);
  assert.equal(
    ingredients.reduce((sum, i) => sum + i.edible_g, 0),
    1020,
  );
  assert.equal(ingredients[0].food.fdc_id, 168290);
  assert.equal(ingredients[0].source_state, "cooked");
  assert.equal(ingredients[0].edible_g, 300);
  assert.deepEqual(
    ingredients.slice(3).map((i) => i.edible_g),
    [30, 10, 20],
  );
  const portion = calculateNutrition(p, 510, { confirmedProfileId: p.id });
  assert.equal(portion.status, "available");
  assert.ok(
    Math.abs(
      portion.portion.nutrients.energy_kcal -
        detail.calculation.total.energy_kcal / 2,
    ) < 0.00001,
  );
  const recipe = (await json("catalog/project-recipes.json")).recipes.find(
    (r) => r.id === p.recipe_id,
  );
  for (const value of [0, -1, Infinity, NaN, 100001])
    assert.throws(
      () => validateProfile({ ...detail.profile, serving_g: value }, recipe),
      /单份参考克数/,
    );
});

test("项目新增菜谱独立合并并校验正文摘要，不改变上游归档及既有图片", async () => {
  const upstream = await json("catalog/howtocook.json");
  const project = await json("catalog/project-recipes.json");
  const combined = await loadRecipeSources(root);
  assert.deepEqual(
    combined.recipes.slice(0, upstream.recipes.length),
    upstream.recipes,
  );
  assert.equal(
    combined.recipes.length,
    upstream.recipes.length + project.recipes.length,
  );
  assert.equal(combined.source_commit, upstream.source_commit);
  const config = await json("catalog/illustrations.json");
  const content = await loadRecipeContents(root, combined, config);
  for (const recipe of project.recipes) {
    assert.match(recipe.id, /^catalog-/);
    assert.equal(recipe.origin, "project");
    assert.match(content.get(recipe.id).introduction, /项目整理/);
  }
  const invalid = structuredClone(combined);
  invalid.recipes.find((r) => r.origin === "project").blob_sha = "0".repeat(40);
  await assert.rejects(
    () => loadRecipeContents(root, invalid, config),
    /原文摘要不一致/,
  );
  const old = JSON.parse(
    execFileSync("git", ["show", "HEAD:catalog/variants.json"]),
  );
  const variants = await json("catalog/variants.json");
  for (const artwork of old.artworks)
    assert.deepEqual(
      variants.artworks.find((a) => a.key === artwork.key).variants,
      artwork.variants,
    );
});

test("项目来源拒绝重复ID和越界正文路径，缺少项目文件仍兼容旧仓库", async () => {
  const temporary = await mkdtemp(
    path.join(os.tmpdir(), "recipe-project-sources-"),
  );
  try {
    await mkdir(path.join(temporary, "catalog"));
    const upstream = await json("catalog/howtocook.json");
    await writeFile(
      path.join(temporary, "catalog/howtocook.json"),
      JSON.stringify(upstream),
    );
    assert.deepEqual(await loadRecipeSources(temporary), upstream);
    const project = await json("catalog/project-recipes.json");
    for (const failure of ["duplicate", "path", "live-wikibooks-page"]) {
      const invalid = structuredClone(project);
      if (failure === "duplicate")
        invalid.recipes[1].id = invalid.recipes[0].id;
      else if (failure === "path") invalid.recipes[0].path = "../outside.md";
      else
        invalid.recipes.find((recipe) => recipe.license).source_url =
          "https://en.wikibooks.org/wiki/Cookbook:Quinoa_(Cooked)";
      await writeFile(
        path.join(temporary, "catalog/project-recipes.json"),
        JSON.stringify(invalid),
      );
      await assert.rejects(
        () => loadRecipeSources(temporary),
        /来源缺失、重复或路径/,
      );
    }
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
});

test("Wikibooks 菜谱的固定修订、署名和授权随轻量目录及正文发布", async () => {
  const lite = await json("public/manifest-lite.json");
  const nutrition = await json("public/nutrition/index-lite.json");
  const batches = await Promise.all(
    ["001", "002", "003"].map((batch) =>
      json(`sources/prompts/WIKIBOOKS_COOKBOOK_${batch}.json`),
    ),
  );
  assert.deepEqual(
    batches.map(({ artworks }) => artworks.length),
    [3, 2, 3],
  );
  const unresolved = new Set([
    "wikibooks-quinoa-shiitake-adzuki",
    "wikibooks-khichdi",
    "wikibooks-ragi-dosa",
  ]);
  for (const batch of batches) {
    for (const entry of batch.artworks) {
      assert.equal(entry.visual_review.decision, "approved");
      const artwork = lite.artworks.find(({ key }) => key === entry.key);
      const [reference] = artwork.reference_recipes;
      assert.equal(reference.id, entry.recipe_id);
      assert.equal(reference.license, "CC-BY-SA-4.0");
      assert.equal(reference.url, entry.source_url);
      assert.match(reference.url, /&oldid=\d+$/);
      const details = await json(`public/${artwork.recipe_details.path}`);
      const attribution = details.reference_recipes[0].details.sections.find(
        (section) => section.heading === "来源与许可",
      );
      assert.ok(attribution.markdown.includes(reference.url));
      assert.match(
        attribution.markdown,
        /Wikibooks 贡献者.*改动.*CC BY-SA 4\.0/,
      );
      const row = nutrition.recipes.find(
        (recipe) => recipe.recipe_id === entry.recipe_id,
      );
      assert.equal(
        row.nutrition.status,
        unresolved.has(entry.key) ? "unknown" : "reference",
      );
    }
  }
});

test("燕麦与煎蛋可从公开轻重目录按稳定ID读取，营养使用各自熟食来源", async () => {
  const lite = await json("public/manifest-lite.json");
  const nutrition = await json("public/nutrition/index-lite.json");
  for (const [key, fdc, kcal] of [
    ["plain-oatmeal", 173905, 71],
    ["fried-egg", 173423, 196],
  ]) {
    const artwork = lite.artworks.find((a) => a.key === key);
    assert.deepEqual(artwork.recipe_ids, [`catalog-${key}`]);
    assert.equal(artwork.reference_recipes[0].origin, "project");
    assert.deepEqual(artwork.difficulty, [1]);
    const profile = nutrition.recipes.find(
      (r) => r.recipe_id === `catalog-${key}`,
    ).nutrition;
    assert.equal(profile.method, "usda_direct");
    assert.equal(profile.per_100g.energy_kcal, kcal);
    assert.deepEqual(profile.source.fdc_ids, [fdc]);
    const detail = await json(`public/${profile.details.path}`);
    assert.equal(detail.recipe_source.origin, "project");
    assert.equal(detail.recipe_source.source_commit, undefined);
    assert.equal(detail.recipe_source.version, "1");
    assert.equal(detail.source_records[0].source.fdc_id, fdc);
  }
});
