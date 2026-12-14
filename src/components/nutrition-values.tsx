import { Badge } from "@/components/ui/badge";
import { siteURL } from "@/lib/site-navigation";
import type { NutritionOption } from "@/lib/nutrition-options";
import { ChevronDown, ExternalLink } from "lucide-react";
import { safeExternalURL } from "@/lib/catalog";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

import { nutritionForGrams } from "@/lib/nutrition-portion";
import { AdditionalNutrients } from "@/components/additional-nutrients";

export function ReferenceValues({
  option,
  grams,
  drink,
}: {
  option: NutritionOption;
  grams: number;
  drink: boolean;
}) {
  const { nutrition, recipeName, label, kind } = option;
  const qualified = kind !== "default";
  const estimated =
    nutrition.reference_kind !== "single_food_composition" &&
    ["usda_recipe_estimate", "recipe_estimate"].includes(
      nutrition.method ?? "",
    );
  const title =
    nutrition.estimation_level === "food_group_proxy"
      ? "营养参考（同类食物估算）"
      : estimated
        ? "营养参考（配方估算）"
        : qualified
          ? "营养参考（限定做法）"
          : "营养参考";
  const sourceURL = safeExternalURL(nutrition.source?.url);
  const standardServing = nutrition.per_serving;
  const showServingScope = estimated && qualified && !!standardServing;
  const isStandardServing = standardServing?.grams === grams;
  const portion = isStandardServing
    ? standardServing.nutrients
    : nutritionForGrams(nutrition.per_100g, grams);
  const detailPath = nutrition.details?.path;
  const detailURL =
    detailPath &&
    /^assets\/nutrition\/[a-z0-9-]+\.[a-f0-9]{16}\.json$/.test(detailPath)
      ? typeof window === "undefined"
        ? detailPath
        : siteURL(detailPath).href
      : null;
  const fields = [
    ["energy_kcal", "热量", "kcal"],
    ["protein_g", "蛋白质", "g"],
    ["carbohydrate_g", "碳水化合物", "g"],
    ["fat_g", "脂肪", "g"],
  ] as const;
  return (
    <section
      className="nutrition-reference"
      aria-label={label ? label + " · " + title : title}
    >
      {label && <h4 className="mb-1 text-base font-semibold">{label}</h4>}
      <div className="flex flex-wrap items-center gap-2">
        <p className="nutrition-heading">{title}</p>
        <Badge variant="secondary">
          {kind === "default"
            ? "默认参考"
            : kind === "proxy"
              ? "同类代理"
              : "限定吃法"}
        </Badge>
      </div>
      <p className="nutrition-basis">
        每100g可食部分{qualified && recipeName ? ` · ${recipeName}` : ""}
      </p>
      {showServingScope && nutrition.scope && (
        <p className="detail-scope">{nutrition.scope}</p>
      )}
      <dl className="nutrition-values">
        {fields.map(([key, label, unit]) => {
          const value = nutrition.per_100g[key];
          const formatted =
            value === null
              ? "暂无数据"
              : key === "energy_kcal"
                ? `${estimated ? `约 ${value.toFixed(1)}` : value} kcal / 100 g`
                : `${value > 0 && value < 0.01 ? "<0.01" : value.toFixed(2)} ${unit}`;
          return (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{formatted}</dd>
            </div>
          );
        })}
      </dl>
      {(grams !== 100 || isStandardServing) && portion && (
        <div
          className="nutrition-portion"
          aria-live="polite"
          aria-label={`${grams}g营养参考`}
        >
          <p>
            {isStandardServing
              ? `${drink ? "一杯" : "一人份"}营养估算 · ${grams}g`
              : `${grams}g 营养参考${estimated ? "（估算）" : ""}`}
          </p>
          <dl>
            {fields.map(([key, label, unit]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>
                  {portion[key] === null
                    ? "暂无数据"
                    : `${key === "energy_kcal" ? "约 " : ""}${portion[key] > 0 && portion[key] < 0.01 ? "<0.01" : portion[key].toFixed(key === "energy_kcal" ? 1 : 2)} ${unit}`}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {estimated ? (
        <div className="nutrition-limits">
          <p>
            家庭配方估算，非实测
            {nutrition.final_weight
              ? ` · 成品约${nutrition.final_weight.grams}g（${nutrition.final_weight.is_measured === true ? "实测" : "假设"}）`
              : ""}
          </p>
          {!!nutrition.match?.food_proxies?.length && (
            <p>
              同类代理：
              {nutrition.match.food_proxies
                .map((p) => `${p.target} → ${p.reference_name}`)
                .join("；")}
            </p>
          )}
          {nutrition.match?.brand && <p>限定品牌：{nutrition.match.brand}</p>}
        </div>
      ) : (
        nutrition.scope && <p className="detail-scope">{nutrition.scope}</p>
      )}
      <AdditionalNutrients
        data={nutrition.additional_nutrients}
        grams={grams}
      />
      <Collapsible className="nutrition-explanation">
        <CollapsibleTrigger>
          数据与估算依据
          <ChevronDown aria-hidden="true" />
        </CollapsibleTrigger>
        <CollapsibleContent forceMount className="data-[state=closed]:hidden">
          {estimated && !showServingScope && nutrition.scope && (
            <p className="detail-scope">{nutrition.scope}</p>
          )}
          {nutrition.source && (
            <p className="nutrition-version">
              来源版本：{nutrition.source.version}
            </p>
          )}
          {sourceURL && (
            <a
              className="nutrition-source"
              href={sourceURL}
              target="_blank"
              rel="noopener noreferrer"
            >
              营养参考来源
              <ExternalLink aria-hidden="true" />
            </a>
          )}
          {detailURL && (
            <a
              className="nutrition-source"
              href={detailURL}
              target="_blank"
              rel="noopener noreferrer"
            >
              完整营养依据（JSON）
              <ExternalLink aria-hidden="true" />
            </a>
          )}
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
