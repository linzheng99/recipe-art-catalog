const validId = (id) => typeof id === "string" && id.trim().length > 0;
const object = (value) => value !== null && typeof value === "object";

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
    }
    checkDefault(row, byId);
  }
  return byId;
}
