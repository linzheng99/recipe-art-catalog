const validId = (id) => typeof id === "string" && id.trim().length > 0;
const object = (value) => value !== null && typeof value === "object";
const nutrients = ["energy_kcal", "protein_g", "carbohydrate_g", "fat_g"];

function checkReference(profile) {
  function requireField(ok, field) {
    if (!ok)
      throw new Error(
        `营养方案字段无效 ${profile.recipe_id} / ${profile.id} / ${field}`,
      );
  }
  function checkValues(values, path) {
    for (const field of nutrients) {
      const value = values?.[field];
      requireField(
        value === null || (Number.isFinite(value) && value >= 0),
        path + "." + field,
      );
    }
  }
  requireField(profile.basis === "per_100g", "basis");
  requireField(validId(profile.scope), "scope");
  requireField(object(profile.match) && !Array.isArray(profile.match), "match");
  requireField(validId(profile.recipe_blob_sha), "recipe_blob_sha");
  requireField(validId(profile.data_version), "data_version");
  requireField(validId(profile.source?.version), "source.version");
  requireField(/^https:\/\//.test(profile.source?.url), "source.url");
  checkValues(profile.per_100g, "per_100g");
  requireField(
    nutrients.some((k) => profile.per_100g[k] !== null),
    "per_100g",
  );
  if (profile.per_serving != null) {
    const { grams, nutrients: values } = profile.per_serving;
    requireField(
      Number.isFinite(grams) && grams > 0 && grams === profile.serving_g,
      "per_serving.grams",
    );
    checkValues(values, "per_serving.nutrients");
  }
  const detail = profile.details;
  requireField(
    Number.isSafeInteger(detail?.bytes) && detail.bytes > 0,
    "details.bytes",
  );
  requireField(/^[a-f0-9]{64}$/.test(detail.sha256), "details.sha256");
  requireField(
    /^assets\/nutrition\/[a-z0-9-]+\.[a-f0-9]{16}\.json$/.test(detail.path) &&
      detail.path.endsWith("." + detail.sha256.slice(0, 16) + ".json"),
    "details.path",
  );
}

// JSON 对象键序无关，数组顺序和 null 均有意义。返回首个不一致字段，避免输出整份配方。
function difference(expected, actual, path) {
  if (expected === actual) return null;
  if (
    !object(expected) ||
    !object(actual) ||
    Array.isArray(expected) !== Array.isArray(actual)
  )
    return path;
  for (const key of new Set([
    ...Object.keys(expected),
    ...Object.keys(actual),
  ])) {
    const child = path + "." + key;
    if (!Object.hasOwn(expected, key) || !Object.hasOwn(actual, key))
      return child;
    const mismatch = difference(expected[key], actual[key], child);
    if (mismatch) return mismatch;
  }
  return null;
}

function checkDefault(row, byId) {
  const n = row.nutrition;
  const primary = n?.profile_id;
  const fail = (field) => {
    throw new Error(
      `默认营养引用不一致 ${row.recipe_id} / ${primary ?? n?.id ?? "unknown"} / ${field}`,
    );
  };
  if (n?.status === "unknown") {
    if (
      primary != null ||
      n.id != null ||
      !object(n.per_100g) ||
      Object.values(n.per_100g).some((x) => x !== null) ||
      n.per_serving != null
    )
      fail("nutrition");
    return;
  }
  if (
    n?.status !== "reference" ||
    !validId(primary) ||
    !row.profile_ids.includes(primary)
  )
    fail("nutrition.profile_id");
  if (n.id !== primary) fail("nutrition.id");
  // 轻量客户端沿用原行的对象及 profile_id。只有完整索引还存有独立的原方案副本。
  if (byId.get(primary) === n) return;
  const { profile_id, ...projection } = n;
  const field = difference(byId.get(profile_id), projection, "nutrition");
  if (field) fail(field);
}

// 完整入口可保留未被当前行引用的历史方案。仅核准 profile_ids 指向的方案。
export function validateNutritionLinks({ profiles, recipes }) {
  if (!Array.isArray(profiles) || !Array.isArray(recipes))
    throw new Error("营养目录缺少 profiles 或 recipes");
  const byId = new Map();
  for (const p of profiles) {
    if (!validId(p?.id) || !validId(p.recipe_id) || byId.has(p.id))
      throw new Error(`营养方案 ID 缺失或重复 ${p?.recipe_id} / ${p?.id}`);
    byId.set(p.id, p);
  }
  const seenRecipes = new Set();
  for (const row of recipes) {
    const recipe = row?.recipe_id;
    if (
      !validId(recipe) ||
      seenRecipes.has(recipe) ||
      !Array.isArray(row.profile_ids)
    )
      throw new Error(`菜谱缺失、重复或缺少 profile_ids ${recipe}`);
    seenRecipes.add(recipe);
    const seen = new Set();
    for (const id of row.profile_ids) {
      const p = byId.get(id);
      if (
        !p ||
        p.recipe_id !== recipe ||
        seen.has(id) ||
        p.status !== "reference" ||
        p.review_status !== "approved"
      )
        throw new Error(
          `营养方案缺失、重复、未审核或关联错误 ${recipe} / ${id} / profile_ids`,
        );
      seen.add(id);
      checkReference(p);
    }
    checkDefault(row, byId);
  }
  return byId;
}

// 轻量入口的嵌套方案只可出现在所属行，不能用其他行的同名引用补齐。
export function restoreNutritionLite(lite) {
  if (
    lite?.format !== "nutrition-lite" ||
    !Array.isArray(lite.recipes) ||
    Object.hasOwn(lite, "profiles")
  )
    throw new Error("invalid_lite_format");
  const profiles = [];
  for (const row of lite.recipes) {
    const {
      recipe_id,
      profile_ids,
      nutrition,
      nutrition_profiles = [],
    } = row ?? {};
    if (!Array.isArray(nutrition_profiles) || !Array.isArray(profile_ids))
      throw new Error(`非法轻量方案列表 ${recipe_id}`);
    const nested = [...nutrition_profiles];
    if (nutrition?.status === "reference") nested.unshift(nutrition);
    const ids = new Set(nested.map((p) => p?.id));
    for (const id of profile_ids)
      if (!ids.has(id))
        throw new Error(`营养方案缺失 ${recipe_id} / ${id} / profile_ids`);
    const references = new Set(profile_ids);
    for (const p of nested) {
      if (p?.recipe_id !== recipe_id || !references.has(p?.id))
        throw new Error(`轻量方案归属错误 ${recipe_id} / ${p?.id}`);
      profiles.push(p);
    }
  }
  const index = { ...lite, profiles };
  validateNutritionLinks(index);
  return index;
}
