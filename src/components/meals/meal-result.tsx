import { allergenLabels, type MealPortion } from "@/lib/meal-planner.mjs";
const nutrients = [
  ["energy_kcal", "热量", "kcal"],
  ["protein_g", "蛋白质", "g"],
  ["carbohydrate_g", "碳水", "g"],
  ["fat_g", "脂肪", "g"],
  ["sodium_mg", "钠", "mg"],
  ["fiber_g", "膳食纤维", "g"],
  ["total_sugars_g", "总糖", "g"],
  ["added_sugars_g", "添加糖", "g"],
  ["saturated_fat_g", "饱和脂肪", "g"],
] as const;

export function MealResult({
  result,
  half,
}: {
  result: MealPortion | null;
  half: boolean;
}) {
  return (
    <>
      {" "}
      {result ? (
        <div aria-live="polite" className="grid gap-2">
          <p className="text-sm font-medium">
            {half ? "半份" : "整份"}估算 ·{" "}
            {result.grams === null ? "总克重未知" : `${result.grams} g`}
          </p>
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            {nutrients.map(([key, label, unit]) => (
              <div key={key}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd>
                  {result.nutrients[key] === null
                    ? "未知"
                    : `${Number(result.nutrients[key].toFixed(1))} ${unit}`}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-sm">
            配方已识别的过敏原 ·{" "}
            {result.allergens.contains
              .map((key) => allergenLabels[key])
              .join("、") || "暂无记录"}
            。
            {result.allergens.ingredient_status === "unknown" &&
              "实际配料待核对。"}
            交叉接触未知。
          </p>
        </div>
      ) : (
        <p role="alert">请填写有效的克数或标准规格份数。</p>
      )}
    </>
  );
}
