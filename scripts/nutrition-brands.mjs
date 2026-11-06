import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  readJSON,
  atomicJSON,
  sha256,
  nutritionRoot,
} from "./nutrition-usda.mjs";

const URL = "https://www.mcdonalds.com.cn/nutrition_calculator";

export function extractMcDonaldsSnapshot(
  html,
  retrievedAt = new Date().toISOString(),
) {
  const match = html.match(/var raw_data\s*=\s*(\{[^\n]+\});/);
  const date = html.match(/更新时间为\s*(\d{4})年(\d{1,2})月/);
  if (
    !match ||
    !date ||
    !/parseFloat\(kj\)\s*\/\s*4\.184/.test(html) ||
    !/Math\.round\(kcal\)/.test(html)
  )
    throw new Error(
      "官网数据布局、版本或能量算法变化，需要重新核对；未写入缓存",
    );
  const raw = JSON.parse(match[1]);
  const products = Object.values(raw.Product).filter((p) =>
    ["42", "47", "49", "21", "23"].includes(p.id),
  );
  if (products.length !== 5 || !Number.isFinite(Date.parse(retrievedAt)))
    throw new Error("所选产品或获取日期缺失");
  const response = {
    products: products.map(({ id, title, ProductType }) => ({
      id,
      title,
      ProductType,
    })),
    product_types: Object.fromEntries(
      products.flatMap((p) =>
        p.ProductType.map((id) => {
          const type = raw.ProductType[id];
          if (
            !type ||
            !Array.isArray(type.nutrition) ||
            type.nutrition.length !== 14
          )
            throw new Error("官方产品规格结构变化");
          return [id, { id, title: type.title, nutrition: type.nutrition }];
        }),
      ),
    ),
    column_map: { energy_kj: 1, protein_g: 2, fat_g: 3, carbohydrate_g: 4 },
    energy_conversion: {
      kcal_per_kj: 1 / 4.184,
      rounding: "Math.round(kJ / 4.184), same as official formatKcal",
    },
    unverified_fields: [0, 6, 7, 8, 9, 10, 11, 12, 13],
  };
  return {
    schema_version: 1,
    provider: "mcdonalds_cn",
    url: URL,
    retrieved_at: retrievedAt,
    publication_date: `${date[1]}-${date[2].padStart(2, "0")}`,
    publication_date_basis:
      "官网营养说明标注的数据更新时间；获取日期另列，不将获取日期当修订日期。",
    page_sha256: sha256(html),
    raw_sha256: sha256(JSON.stringify(response)),
    response,
    note: "仅缓存公开营养数值、产品与规格标识。数组第0项重量单位未在可见页面确认，单份克数保持null。候选快照不等于营养审核通过。",
  };
}

export async function syncBrandSnapshot(
  name,
  { root = nutritionRoot, fetchImpl = fetch } = {},
) {
  if (!/^mcdonalds-cn-[a-z0-9-]+$/.test(name))
    throw new Error(
      "快照名须以mcdonalds-cn-开头，仅使用小写字母、数字和连字符",
    );
  const filename = path.join(
    root,
    "sources/nutrition/restaurant",
    `${name}.json`,
  );
  try {
    return { status: "cached_unchanged", snapshot: await readJSON(filename) };
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  let response;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await fetchImpl(URL, {
        signal: AbortSignal.timeout(20000),
        credentials: "omit",
      });
      if (response.ok) break;
      if (response.status !== 429 && response.status < 500)
        throw new Error(`HTTP ${response.status}`);
      if (attempt === 2) throw new Error(`HTTP ${response.status}`);
    } catch (e) {
      if (attempt === 2 || /^HTTP 4(?!29)/.test(e.message)) throw e;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
  }
  const snapshot = extractMcDonaldsSnapshot(await response.text());
  // 只新增候选快照，不自动修改已审核映射或覆盖旧缓存，网络失败不影响公开数据。
  await atomicJSON(filename, snapshot);
  return { status: "saved_pending_review", snapshot };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    if (process.argv.length !== 3)
      throw new Error(
        "用法：npm run nutrition:brands -- mcdonalds-cn-YYYYMMDD；已有快照只读缓存，更新时使用新名称",
      );
    const result = await syncBrandSnapshot(process.argv[2]);
    console.log(
      JSON.stringify({
        status: result.status,
        raw_sha256: result.snapshot.raw_sha256,
        publication_date: result.snapshot.publication_date,
        retrieved_at: result.snapshot.retrieved_at,
      }),
    );
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
