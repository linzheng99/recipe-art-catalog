import type { Artwork, NutritionReference } from "./catalog-types";

export interface NutritionOption {
  id: string;
  nutrition: NutritionReference;
  recipeId?: string;
  recipeName?: string;
  kind: "default" | "scoped" | "proxy";
  label?: string;
}

function hasReference(n: NutritionReference) {
  return (
    n.status === "reference" &&
    n.basis === "per_100g" &&
    n.review_status !== "pending" &&
    Object.values(n.per_100g).some((value) => value !== null)
  );
}

// 短标题只用于显示。新吃法没有定制标题时仍可按已审核的可食部分与范围比较。
const captions = new Map([
  ["lean-pork-meatball-soup-with-broth-v1", "连汤吃"],
  ["lean-pork-meatball-soup-meatballs-only-v1", "只吃肉丸（固形物）"],
]);

export function servingCaption(id?: string) {
  return id ? captions.get(id) : undefined;
}

export function nutritionOptions(item: Artwork) {
  const approved =
    item.nutrition_profiles?.filter(
      (p) => p.review_status === "approved" && hasReference(p),
    ) ?? [];
  const primary = item.nutrition;
  const reference = approved.find((p) => p.id === primary.profile_id);
  const options: NutritionOption[] = [];
  if (hasReference(primary)) {
    options.push({
      id: primary.profile_id ?? item.key,
      recipeId: primary.recipe_id ?? reference?.recipe_id,
      kind:
        primary.estimation_level === "food_group_proxy" ? "proxy" : "default",
      nutrition: {
        ...primary,
        final_weight: primary.final_weight ?? reference?.final_weight,
        match: primary.match ?? reference?.match,
        details: primary.details ?? reference?.details,
      },
    });
  }
  for (const profile of approved) {
    if (options.some((o) => o.id === profile.id)) continue;
    options.push({
      id: profile.id,
      recipeId: profile.recipe_id,
      nutrition: profile,
      kind:
        profile.estimation_level === "food_group_proxy" ? "proxy" : "scoped",
    });
  }
  // 插画的示例份量不能变成同一菜谱多个吃法的默认选择。
  const counts = new Map<string, number>();
  for (const option of options)
    if (option.recipeId)
      counts.set(option.recipeId, (counts.get(option.recipeId) ?? 0) + 1);
  for (const option of options) {
    option.recipeName = item.reference_recipes.find(
      (r) => r.id === option.recipeId,
    )?.name;
    if (option.recipeId && (counts.get(option.recipeId) ?? 0) > 1) {
      if (option.kind === "default") option.kind = "scoped";
      option.label =
        servingCaption(option.id) ??
        option.nutrition.match?.edible_part ??
        option.nutrition.scope ??
        option.id;
    }
  }
  return options;
}
