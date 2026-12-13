import { uniqueIndex } from "./catalog-index.mjs";
import path from "node:path";
import { readJSON, sha256 } from "./nutrition-usda.mjs";
import {
  emptyNutrients,
  ensure,
  foodReferenceKey,
  readFoodSnapshot,
  round,
} from "./nutrition-model.mjs";
import { additionalForProfile } from "./nutrition-additional.mjs";
export { calculateFoodServings } from "../src/lib/nutrition-client.mjs";

export const FOOD_RULES_VERSION = "food-reference-1.0.0";
const keys = Object.keys(emptyNutrients());

function compilePackagedFallback(entry, snapshots) {
  const { grams, food, listing } = entry.packaged_reference;
  ensure(
    entry.kind === "branded_food" &&
      entry.market === "CN-mainland" &&
      entry.artwork_key === "regular-instant-noodle-cup" &&
      entry.source_status === "official_data_unavailable" &&
      !entry.source &&
      !entry.fallback_food_id &&
      Number.isSafeInteger(grams) &&
      grams > 0 &&
      entry.name.includes(` ${grams} 克）`) &&
      Boolean(food) !== Boolean(listing),
    "整桶粗估的商品规格或来源无效",
  );
  let per100g, source, referenceName, reason;
  if (food) {
    ensure(foodReferenceKey(food) === "mext:01057", "干态方便面来源基准错误");
    ({ per_100g: per100g, source } = readFoodSnapshot(
      snapshots.get(foodReferenceKey(food)) ?? {},
      food,
    ));
    referenceName = "MEXT 通用油炸方便面，干态含随附调料";
    reason = "按同类干态方便面与商品净重粗估，无法区分各口味的品牌配方。";
  } else {
    const snapshot = snapshots.get(listing.snapshot);
    const label = snapshot?.response;
    ensure(
      snapshot?.schema_version === 1 &&
        snapshot.provider === "hiyou_listing" &&
        snapshot.url ===
          "https://hiyou.co/products/master-kong-big-bowl-noodle-pickled-cabbage-159g" &&
        Number.isFinite(Date.parse(snapshot.retrieved_at)) &&
        snapshot.raw_sha256 === sha256(JSON.stringify(label)) &&
        snapshot.raw_sha256 === listing.snapshot_sha256 &&
        label?.barcode === listing.barcode &&
        label.name === entry.name &&
        label.net_g === grams &&
        label.basis === "per_100g_as_sold" &&
        keys.every(
          (key) =>
            Number.isFinite(label.per_100g?.[key]) && label.per_100g[key] >= 0,
        ),
      "零售商营养记录与条码、规格或快照不一致",
    );
    per100g = label.per_100g;
    source = {
      name: "HiYou 同条码商品页",
      url: snapshot.url,
      version: `${snapshot.retrieved_at.slice(0, 10)} / ${snapshot.raw_sha256.slice(0, 16)}`,
      retrieved_at: snapshot.retrieved_at,
      raw_sha256: snapshot.raw_sha256,
      barcode: label.barcode,
      evidence_type: "retailer_listing",
    };
    referenceName = `HiYou 同条码 ${grams} 克商品数据`;
    reason =
      "条码与净含量匹配，但数据来自英国零售商商品页，仍需核对中国大陆包装原标签。";
  }
  return {
    requires_explicit_acceptance: true,
    estimation_level: "food_group_proxy",
    target_food_id: entry.id,
    basis: "per_100g_as_sold",
    notice: `${reason} 整桶值按冲泡前净含量换算，假设用完面饼和全部料包。`,
    per_100g: per100g,
    per_package: {
      grams,
      nutrients: Object.fromEntries(
        keys.map((key) => [
          key,
          per100g[key] === null ? null : round((per100g[key] * grams) / 100),
        ]),
      ),
    },
    match: {
      food_proxies: [
        { target: entry.name, reference_name: referenceName, reason },
      ],
    },
    source,
  };
}

function validateReview(review, usable) {
  ensure(
    review?.status === (usable ? "approved" : "reviewed_without_reference") &&
      typeof review.reviewer === "string" &&
      review.reviewer.trim() &&
      Number.isFinite(Date.parse(review.reviewed_at)) &&
      review.evidence?.length >= (usable ? 2 : 1) &&
      review.evidence.every((e) => /^https:\/\//.test(e.url) && e.note?.trim()),
    "食品参考缺少审核证据",
  );
}

function compileSpriteLabel(entry, snapshot) {
  const url = "https://www.coca-cola.com/hk/zh/brands/sprite";
  const label = snapshot?.response;
  ensure(
    entry.brand === "雪碧 Sprite" &&
      entry.market === "HK" &&
      entry.artwork_key === "lemon-lime-soda" &&
      snapshot?.schema_version === 1 &&
      snapshot.provider === "sprite_hk" &&
      snapshot.url === url &&
      Number.isFinite(Date.parse(snapshot.retrieved_at)) &&
      snapshot.raw_sha256 === sha256(JSON.stringify(label)) &&
      snapshot.raw_sha256 === entry.source.snapshot_sha256 &&
      label?.serving_ml === 100 &&
      Array.isArray(label.products),
    "雪碧官方标签的地区、单位或摘要不一致",
  );
  const product = label.products.find(
    (row) => row.id === entry.source.product_id,
  );
  ensure(product?.name === entry.name, "雪碧产品与营养标签映射错误");
  const values = product.per_100ml;
  ensure(
    keys.every(
      (key) =>
        values?.[key] === null ||
        (Number.isFinite(values?.[key]) && values[key] >= 0),
    ) && keys.some((key) => values[key] !== null),
    "每100毫升官方营养值无效",
  );
  return {
    status: "reference",
    review_status: "approved",
    method: "official_label",
    basis: "per_serving",
    per_100g: emptyNutrients(),
    per_serving: {
      label: "100 毫升",
      grams: null,
      milliliters: label.serving_ml,
      nutrients: values,
    },
    scope: `中国香港${entry.name}官方标签。按实际饮用体积换算，其他地区或配方使用对应包装标签。`,
    source: {
      name: "香港可口可乐官网雪碧营养标签",
      url,
      version: `${snapshot.retrieved_at.slice(0, 10)} / ${snapshot.raw_sha256.slice(0, 16)}`,
      retrieved_at: snapshot.retrieved_at,
      raw_sha256: snapshot.raw_sha256,
      product_id: product.id,
    },
    requires_independent_match: true,
  };
}

export function compileFoodCatalog(
  document,
  { profiles, artworks, snapshots },
) {
  ensure(
    document.schema_version === 1 && Array.isArray(document.foods),
    "食品目录schema错误",
  );
  const images = uniqueIndex(artworks, (a) => a.key, "食品插画");
  const byProfile = uniqueIndex(profiles, (p) => p.id, "营养方案");
  const ids = new Set();
  const foods = document.foods.map((entry) => {
    ensure(
      /^food-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.id) && !ids.has(entry.id),
      "食品ID重复或非法",
    );
    ids.add(entry.id);
    const artwork = images.get(entry.artwork_key);
    ensure(artwork?.variants && entry.name?.trim(), "食品图片映射或名称缺失");
    ensure(
      ["generic_food", "branded_food"].includes(entry.kind),
      "食品类型错误",
    );
    let nutrition;
    const pendingGeneric =
      entry.kind === "generic_food" &&
      entry.source_status === "direct_data_unavailable";
    if (entry.kind === "generic_food" && !pendingGeneric) {
      validateReview(entry.review, true);
      const profile = entry.profile_id && byProfile.get(entry.profile_id);
      if (entry.profile_id)
        ensure(
          profile?.review_status === "approved" &&
            profile.method === "usda_direct" &&
            artwork.recipe_ids.includes(profile.recipe_id),
          "通用食品方案与图片映射错误",
        );
      const reference =
        profile ??
        readFoodSnapshot(snapshots.get(entry.food?.fdc_id) ?? {}, entry.food);
      nutrition = {
        status: "reference",
        review_status: "approved",
        method: "usda_direct",
        basis: "per_100g",
        per_100g: reference.per_100g,
        additional_nutrients:
          profile?.additional_nutrients ??
          additionalForProfile([reference], null),
        per_serving: null,
        scope: profile?.scope ?? entry.scope,
        source: reference.source,
        ...(profile
          ? { profile_id: profile.id, recipe_id: profile.recipe_id }
          : {}),
        requires_independent_match: true,
      };
      ensure(nutrition.scope?.trim(), "通用食品缺少适用范围");
    } else if (entry.source?.provider === "sprite_hk") {
      validateReview(entry.review, true);
      nutrition = compileSpriteLabel(
        entry,
        snapshots.get(entry.source.snapshot),
      );
    } else if (entry.source) {
      validateReview(entry.review, true);
      ensure(
        entry.brand === "McDonald’s 麦当劳" && entry.market === "CN-mainland",
        "品牌及地区与来源不一致",
      );
      const snapshot = snapshots.get(entry.source.snapshot);
      ensure(
        snapshot?.schema_version === 1 &&
          snapshot.provider === "mcdonalds_cn" &&
          snapshot.url ===
            "https://www.mcdonalds.com.cn/nutrition_calculator" &&
          snapshot.raw_sha256 === sha256(JSON.stringify(snapshot.response)) &&
          snapshot.raw_sha256 === entry.source.snapshot_sha256 &&
          Number.isFinite(Date.parse(snapshot.retrieved_at)) &&
          snapshot.publication_date &&
          /^[a-f0-9]{64}$/.test(snapshot.page_sha256),
        "品牌营养缓存或版本摘要不一致",
      );
      const product = snapshot.response.products.find(
        (p) => p.id === entry.source.product_id,
      );
      const type = snapshot.response.product_types[entry.source.type_id];
      ensure(
        product?.ProductType.includes(entry.source.type_id) &&
          type &&
          entry.name.includes(product.title) &&
          (type.title === "1个" || entry.name.includes(type.title)),
        "品牌产品及规格映射错误",
      );
      ensure(
        JSON.stringify(snapshot.response.column_map) ===
          JSON.stringify({
            energy_kj: 1,
            protein_g: 2,
            fat_g: 3,
            carbohydrate_g: 4,
          }),
        "品牌营养字段位置变化，须重新审核",
      );
      const amount = (index) => {
        const value = type.nutrition[index];
        if (value === null) return null;
        ensure(
          typeof value === "string" &&
            value.trim() &&
            Number.isFinite(Number(value)) &&
            Number(value) >= 0,
          "品牌营养数值非法或缺失，不能默认0",
        );
        return Number(value);
      };
      const energyKJ = amount(1);
      const values = {
        energy_kcal: energyKJ === null ? null : Math.round(energyKJ / 4.184),
        protein_g: amount(2),
        carbohydrate_g: amount(4),
        fat_g: amount(3),
      };
      ensure(
        keys.some((k) => values[k] !== null),
        "品牌来源没有可用营养",
      );
      nutrition = {
        status: "reference",
        review_status: "approved",
        method: "official_label",
        basis: "per_serving",
        per_100g: emptyNutrients(),
        per_serving: {
          label: type.title,
          grams: null,
          nutrients: values,
          energy_kj: energyKJ,
        },
        scope: `仅适用中国大陆${entry.name}，官网标准${type.title}；不含套餐饮料、配菜、额外蘸酱或改配。单份克数未核实，不能按克换算。`,
        source: {
          name: "麦当劳中国官网营养计算器",
          url: snapshot.url,
          version: `${snapshot.publication_date} / ${snapshot.raw_sha256.slice(0, 16)}`,
          publication_date: snapshot.publication_date,
          retrieved_at: snapshot.retrieved_at,
          raw_sha256: snapshot.raw_sha256,
          product_id: product.id,
          type_id: type.id,
        },
        requires_independent_match: true,
      };
    } else {
      validateReview(entry.review, false);
      ensure(
        entry.reason?.trim() &&
          (pendingGeneric
            ? !entry.brand &&
              !entry.food &&
              !entry.profile_id &&
              Boolean(entry.fallback_food_id)
            : entry.brand?.trim() &&
              entry.market === "CN-mainland" &&
              entry.source_status === "official_data_unavailable"),
        "未知食品参考缺少具体原因或同类代理",
      );
      nutrition = {
        status: "unknown",
        review_status: "reviewed_without_reference",
        basis: null,
        method: null,
        per_100g: emptyNutrients(),
        per_serving: null,
        source: null,
        scope: entry.reason,
        requires_independent_match: true,
      };
    }
    return {
      id: entry.id,
      name: entry.name,
      kind: entry.kind,
      artwork_key: entry.artwork_key,
      brand: entry.brand ?? null,
      market: entry.market ?? "US",
      images: Object.fromEntries(
        ["256", "512"].map((size) => [size, artwork.variants[size].path]),
      ),
      illustration_only: true,
      ...(entry.kind === "branded_food" && entry.catalog_card === true
        ? { catalog_card: true }
        : {}),
      illustration_match:
        entry.kind === "branded_food"
          ? "generic_visual_reference"
          : "generic_food",
      nutrition,
      ...(entry.fallback_food_id
        ? { fallback_food_id: entry.fallback_food_id }
        : {}),
      ...(entry.packaged_reference
        ? { fallback: compilePackagedFallback(entry, snapshots) }
        : {}),
      review: entry.review,
    };
  });
  const byFood = new Map(foods.map((food) => [food.id, food]));
  for (const food of foods) {
    if (!food.fallback_food_id) continue;
    const generic = byFood.get(food.fallback_food_id);
    ensure(
      (food.kind === "branded_food" || food.nutrition.status === "unknown") &&
        generic?.kind === "generic_food" &&
        generic.nutrition.status === "reference" &&
        generic.artwork_key === food.artwork_key,
      "回退必须明确指向同类通用食品，不可覆盖有效营养、循环或跨类",
    );
    const isBrand = food.kind === "branded_food";
    food.fallback = {
      requires_explicit_acceptance: true,
      estimation_level: "food_group_proxy",
      target_food_id: food.id,
      reference_food_id: generic.id,
      notice: isBrand
        ? `可选择${generic.name}作同类粗估，不代表${food.name}的官方数值；须自行提供实际可食克数，不能按品牌名称自动套用。`
        : `可选择${generic.name}作同类粗估。${food.nutrition.scope} 只按实际可食克数换算。`,
      match: {
        food_proxies: [
          {
            target: food.name,
            reference_name: generic.name,
            reason: isBrand
              ? "品牌与通用配方不等价；仅供使用方明确接受的同类粗估。"
              : food.nutrition.scope,
          },
        ],
      },
      per_100g: generic.nutrition.per_100g,
      source: generic.nutrition.source,
    };
  }
  const coverage = {
    total: foods.length,
    generic_reference: foods.filter(
      (f) => f.kind === "generic_food" && f.nutrition.status === "reference",
    ).length,
    generic_proxy_only: foods.filter(
      (f) => f.kind === "generic_food" && f.nutrition.status === "unknown",
    ).length,
    official_label: foods.filter((f) => f.nutrition.method === "official_label")
      .length,
    official_data_unavailable: foods.filter(
      (f) => f.kind === "branded_food" && f.nutrition.status === "unknown",
    ).length,
  };
  return { foods, coverage };
}

export async function loadFoodCatalog(root, profiles, artworks) {
  let document;
  try {
    document = await readJSON(path.join(root, "catalog/nutrition/foods.json"));
  } catch (e) {
    if (e.code === "ENOENT") return { foods: [], coverage: null };
    throw e;
  }
  const snapshots = new Map();
  for (const entry of document.foods) {
    if (entry.food && !snapshots.has(entry.food.fdc_id))
      snapshots.set(
        entry.food.fdc_id,
        await readJSON(
          path.join(
            root,
            "sources/nutrition/usda",
            `${entry.food.fdc_id}.json`,
          ),
        ),
      );
    const composition = entry.packaged_reference?.food;
    if (composition) {
      const key = foodReferenceKey(composition);
      if (!snapshots.has(key))
        snapshots.set(
          key,
          await readJSON(
            path.join(
              root,
              "sources/nutrition",
              composition.provider,
              `${composition.food_id}.json`,
            ),
          ),
        );
    }
    const snapshot =
      entry.source?.snapshot ?? entry.packaged_reference?.listing?.snapshot;
    if (snapshot) {
      ensure(/^[a-z0-9-]+$/.test(snapshot), "非法品牌缓存路径");
      if (!snapshots.has(snapshot))
        snapshots.set(
          snapshot,
          await readJSON(
            path.join(root, "sources/nutrition/restaurant", `${snapshot}.json`),
          ),
        );
    }
  }
  return compileFoodCatalog(document, { profiles, artworks, snapshots });
}
