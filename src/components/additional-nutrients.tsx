import type { AdditionalNutrition } from "@/lib/nutrition-client.mjs";

export function AdditionalNutrients({
  data,
  grams = 100,
}: {
  data?: AdditionalNutrition;
  grams?: number;
}) {
  if (!data || !Number.isFinite(grams) || grams <= 0) return null;
  return (
    <div className="space-y-2" aria-label="其他营养素">
      <p className="nutrition-basis">其他营养素 · {grams}g 可食部分</p>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        {(
          [
            ["total_sugars_g", "总糖", "g"],
            ["added_sugars_g", "添加糖", "g"],
            ["fiber_g", "膳食纤维", "g"],
            ["sodium_mg", "钠", "mg"],
            ["saturated_fat_g", "饱和脂肪", "g"],
          ] as const
        ).map(([key, label, unit]) => {
          const value = data.per_100g[key];
          return (
            <div key={key}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd>
                {value == null
                  ? "暂无数据"
                  : `${Number(((value * grams) / 100).toFixed(2))} ${unit}`}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="text-sm text-muted-foreground">
        总糖包含天然存在的糖和添加糖，添加糖是总糖的一部分。
      </p>
      {data.retention_correction === "not_applied" && (
        <p className="text-sm text-muted-foreground">
          配方估算沿用食材加和与成品重量假设，未做烹饪保留率校正。
        </p>
      )}
    </div>
  );
}
