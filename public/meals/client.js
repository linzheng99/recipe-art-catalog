export const mealNutrients = [
  "energy_kcal",
  "protein_g",
  "carbohydrate_g",
  "fat_g",
  "sodium_mg",
  "fiber_g",
  "total_sugars_g",
  "added_sugars_g",
  "saturated_fat_g",
];

export const allergenLabels = {
  egg: "蛋",
  milk: "乳",
  soy: "大豆",
  wheat: "小麦",
  oats: "燕麦",
  peanut: "花生",
  tree_nut: "树坚果",
  fish: "鱼",
  crustacean: "甲壳类",
};

// 替换时使用新选项自己的建议量，编辑框与计算使用相同的解析规则。
export function resolveMealChoice(slot, change = {}) {
  const choice =
    change.item_id === undefined || change.item_id === slot.item_id
      ? slot
      : slot.alternatives.find((entry) => entry.item_id === change.item_id);
  if (!choice) throw new Error("此组成不支持该替换");
  return {
    item_id: choice.item_id,
    amount: change.amount === undefined ? choice.amount : change.amount,
    ...(choice.unit === undefined ? {} : { unit: choice.unit }),
  };
}

export function validMealAmount(unit, amount, optional) {
  if (!Number.isFinite(amount) || amount < 0 || (amount === 0 && !optional))
    return false;
  if (unit === "g") return amount <= 3000;
  return unit === "serving" && Number.isInteger(amount) && amount <= 10;
}

export function calculateMeal(plan, items, changes = {}, multiplier = 1) {
  if (!Number.isFinite(multiplier) || multiplier <= 0 || multiplier > 10)
    throw new Error("整餐倍数必须大于 0 且不超过 10");
  if (
    Object.keys(changes).some(
      (id) => !plan.slots.some((slot) => slot.id === id),
    )
  )
    throw new Error("未知餐食组成");

  const totals = Object.fromEntries(mealNutrients.map((key) => [key, 0]));
  const contains = new Set();
  let grams = 0;
  let hasFood = false;
  let ingredientsUnknown = !["home_recipe", "brand_serving_mix"].includes(
    plan.method,
  );
  for (const slot of plan.slots) {
    const change = changes[slot.id];
    const { item_id, amount, unit } = resolveMealChoice(slot, change);
    const item = items[item_id];
    // 单位由替换后的食物决定。显式声明只用于核对，不能把份数或毫升当作克数。
    if (
      (unit !== undefined && unit !== item?.unit) ||
      (change?.unit !== undefined && change.unit !== item?.unit)
    )
      throw new Error(
        `整餐单位不匹配 ${plan.id} / ${slot.id}.unit / ${item_id}`,
      );
    if (!item || !validMealAmount(item.unit, amount, slot.optional))
      throw new Error("请填写有效的克数或标准规格份数");
    if (amount === 0) continue;
    hasFood = true;
    if (item.ingredient_status === "unknown") ingredientsUnknown = true;
    for (const allergen of item.contains) contains.add(allergen);
    const factor = (amount * multiplier) / (item.unit === "g" ? 100 : 1);
    const itemGrams =
      item.unit === "g"
        ? amount
        : item.serving_g === null
          ? null
          : amount * item.serving_g;
    grams =
      grams === null || itemGrams === null
        ? null
        : grams + itemGrams * multiplier;
    for (const key of mealNutrients) {
      const value = item.nutrients[key];
      totals[key] =
        totals[key] === null || value == null
          ? null
          : totals[key] + value * factor;
    }
  }
  if (!hasFood) throw new Error("整餐至少保留一项食物");
  return {
    grams: grams === null ? null : Number(grams.toFixed(3)),
    nutrients: Object.fromEntries(
      mealNutrients.map((key) => [
        key,
        totals[key] === null ? null : Number(totals[key].toFixed(6)),
      ]),
    ),
    allergens: {
      contains: [...contains].sort(),
      ingredient_status: ingredientsUnknown ? "unknown" : "listed",
      cross_contact: "unknown",
    },
  };
}

export function matchesMeal(plan, result, filters = {}) {
  const {
    scene,
    heat,
    maxMinutes,
    minProtein,
    maxEnergy,
    maxSodium,
    minFiber,
    excludeDeclaredAllergen,
  } = filters;
  return (
    (!scene || plan.scene === scene) &&
    (!heat || plan.heat === heat) &&
    (maxMinutes == null || plan.prep_minutes <= maxMinutes) &&
    (minProtein == null ||
      (result.nutrients.protein_g !== null &&
        result.nutrients.protein_g >= minProtein)) &&
    (maxEnergy == null ||
      (result.nutrients.energy_kcal !== null &&
        result.nutrients.energy_kcal <= maxEnergy)) &&
    (maxSodium == null ||
      (result.nutrients.sodium_mg !== null &&
        result.nutrients.sodium_mg <= maxSodium)) &&
    (minFiber == null ||
      (result.nutrients.fiber_g !== null &&
        result.nutrients.fiber_g >= minFiber)) &&
    (!excludeDeclaredAllergen ||
      (result.allergens.ingredient_status === "listed" &&
        !result.allergens.contains.includes(excludeDeclaredAllergen)))
  );
}
