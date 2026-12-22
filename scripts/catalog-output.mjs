import { checkDocumentBytes } from "../src/lib/catalog-limits.mjs";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { createRuntimeCatalog } from "./runtime-catalog.mjs";
const hash = (value) => createHash("sha256").update(value).digest("hex");
const assert = (ok, message) => {
  if (!ok) throw new Error(message);
};

// 限制并发打开的文件数，所有详情写完后再按固定次序更新入口。
async function inBatches(rows, work) {
  for (let i = 0; i < rows.length; i += 16)
    await Promise.all(rows.slice(i, i + 16).map(work));
}
export async function validateImages(root, manifest, meals) {
  // Git checkout只需要压缩成品；不依赖未提交的PNG原稿、Python或其他应用仓库。
  const mealArtworks = meals.meals
    .filter((plan) => plan.artwork)
    .map((plan) => ({
      key: `meal-${plan.id}`,
      variants: plan.artwork.variants,
    }));
  await inBatches([...manifest.artworks, ...mealArtworks], async (artwork) => {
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
  });
}
export async function publishCatalog({
  root,
  check,
  manifest,
  mealText,
  nutritionCatalog,
  nutritionLite,
}) {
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
  const entries = {
    meals: ["meals/index.json", mealText],
    meal_descriptor: [
      "meals/descriptor.json",
      JSON.stringify(manifest.meal_catalog) + "\n",
    ],
    nutrition_lite: ["nutrition/index-lite.json", nutritionLite.text],
    nutrition: [
      "nutrition/index.json",
      JSON.stringify(nutritionCatalog.index, null, 2) + "\n",
    ],
    manifest: ["manifest.json", text],
  };
  const runtimeFiles = Object.values(entries);
  // 共用入口按实际发布字节计算，沿用已有的营养、配餐独立版本。
  const descriptor = (path, body) => ({
    path,
    bytes: Buffer.byteLength(body),
    sha256: hash(body),
  });
  const resources = Object.fromEntries(
    Object.entries(entries).map(([key, [file, body]]) => [
      key,
      descriptor(file, body),
    ]),
  );
  const versions = {
    catalog: manifest.version,
    nutrition: manifest.nutrition_catalog.version,
    meals: manifest.meal_catalog.version,
  };
  const lite = JSON.stringify({ ...runtime.index, versions, resources }) + "\n";
  runtimeFiles.push(
    ["manifest-lite.json", lite],
    [
      "manifest-lite.integrity.json",
      JSON.stringify(descriptor("manifest-lite.json", lite)) + "\n",
    ],
  );
  const sizes = Object.fromEntries(
    runtimeFiles.map(([file, body]) => [
      file,
      checkDocumentBytes(file, Buffer.byteLength(body)),
    ]),
  );
  const reportPath = path.join(root, "catalog/NUTRITION_COVERAGE.md");
  if (check)
    assert(
      (await readFile(reportPath, "utf8")) === nutritionCatalog.report,
      "营养覆盖报告过期，请运行 npm run build",
    );
  else await writeFile(reportPath, nutritionCatalog.report);
  async function publish([filename, content]) {
    const target = path.join(root, "public", filename);
    // 相同内容只读校验，避免每轮改写千余个历史地址。缺失和损坏仍可由正常构建恢复。
    try {
      if ((await readFile(target, "utf8")) === content) return;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      if (!check) await mkdir(path.dirname(target), { recursive: true });
    }
    assert(!check, `运行目录过期 ${filename}，请运行 npm run build`);
    await writeFile(target, content);
  }
  await inBatches([...nutritionCatalog.files, ...runtime.details], (detail) =>
    publish([detail.path, detail.text]),
  );
  for (const entry of runtimeFiles) await publish(entry);
  if (!check) {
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
  return sizes;
}
