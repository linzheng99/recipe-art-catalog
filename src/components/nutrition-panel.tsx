import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import type { Artwork } from "@/lib/catalog";
import { nutritionOptions } from "@/lib/nutrition-options";
import { nutritionForGrams } from "@/lib/nutrition-portion";
import { ReferenceValues } from "./nutrition-values";

export function NutritionPanel({ item }: { item: Artwork }) {
  const inputId = useId();
  const drink = item.category === "drink";
  const options = nutritionOptions(item);
  const multi = options.some((o) => o.label);
  const canCompareServings =
    multi && options.every((o) => o.nutrition.per_serving);
  const servingGrams =
    options.length === 1 ? options[0].nutrition.per_serving?.grams : undefined;
  const [amount, setAmount] = useState(() => String(servingGrams ?? 100));
  const [perServing, setPerServing] = useState(true);
  const compareServings = canCompareServings && perServing;
  const grams = amount.trim() ? Number(amount) : NaN;
  const valid = options.every(
    ({ nutrition }) => nutritionForGrams(nutrition.per_100g, grams) !== null,
  );
  if (!options.length)
    return (
      <div className="nutrition-empty">
        <p>营养参考</p>
        <p>暂缺可靠数据</p>
      </div>
    );
  return (
    <div className="nutrition-panel">
      {multi ? (
        <p className="nutrition-notice">
          这道菜有多种吃法，暂无通用默认参考。请按实际吃法核对。
        </p>
      ) : (
        !options.some((o) => o.kind === "default") && (
          <p className="nutrition-notice">
            暂无通用默认参考，以下数据仅适用于注明的做法。
          </p>
        )
      )}
      {canCompareServings && (
        <div
          role="group"
          aria-label="比较吃法"
          className="my-3 flex flex-wrap gap-2"
        >
          {[true, false].map((mode) => (
            <Button
              key={String(mode)}
              type="button"
              size="sm"
              variant={perServing === mode ? "secondary" : "outline"}
              aria-pressed={perServing === mode}
              onClick={() => setPerServing(mode)}
            >
              {mode ? "各自一份" : "相同克数"}
            </Button>
          ))}
        </div>
      )}
      {!compareServings && (
        <div className="nutrition-amount">
          <Label htmlFor={inputId}>食用量</Label>
          <div className="nutrition-amount-input">
            <Input
              id={inputId}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={amount}
              aria-invalid={!valid}
              aria-describedby={`${inputId}-help`}
              onChange={(event) => setAmount(event.target.value)}
            />
            <span>g</span>
          </div>
          <div className="nutrition-presets">
            {[100, 150, 200].map((value) => (
              <Button
                key={value}
                type="button"
                size="sm"
                variant={grams === value ? "secondary" : "ghost"}
                aria-pressed={grams === value}
                onClick={() => setAmount(String(value))}
              >
                {value}g
              </Button>
            ))}
            {servingGrams && (
              <Button
                type="button"
                size="sm"
                variant={grams === servingGrams ? "secondary" : "ghost"}
                aria-pressed={grams === servingGrams}
                onClick={() => setAmount(String(servingGrams))}
              >
                {drink ? "一杯" : "一人份"} · {servingGrams}g
              </Button>
            )}
          </div>
          <p
            id={`${inputId}-help`}
            className="nutrition-amount-help"
            role={!valid ? "alert" : undefined}
          >
            {valid
              ? "按成品可食重量换算，以下基准均为每100g。"
              : "请输入大于0且可计算的有效克数。"}
          </p>
        </div>
      )}
      {options.map((option) => (
        <ReferenceValues
          key={option.id}
          option={option}
          drink={drink}
          grams={
            compareServings
              ? option.nutrition.per_serving!.grams
              : valid
                ? grams
                : NaN
          }
        />
      ))}
    </div>
  );
}
