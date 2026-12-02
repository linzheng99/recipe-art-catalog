import { useId, useState } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { normalize, safeExternalURL } from "@/lib/catalog";
import { calculateFoodServings } from "@/lib/nutrition-client.mjs";
import type { FoodReference, NutrientValues } from "@/lib/nutrition-client.mjs";
import { AdditionalNutrients } from "@/components/additional-nutrients";

function Values({ values }: { values: NutrientValues }) {
  return (
    <dl className="nutrition-values">
      {(
        [
          ["energy_kcal", "热量", "kcal"],
          ["protein_g", "蛋白质", "g"],
          ["carbohydrate_g", "碳水化合物", "g"],
          ["fat_g", "脂肪", "g"],
        ] as const
      ).map(([key, label, unit]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>
            {values[key] === null
              ? "暂无数据"
              : `${values[key].toFixed(key === "energy_kcal" ? 1 : 2)} ${unit}`}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ProxyValue({ food }: { food: FoodReference }) {
  const [acceptProxy, setAcceptProxy] = useState(false);
  const fallback = food.fallback;
  if (!fallback) return null;
  return (
    <Collapsible className="nutrition-explanation">
      <CollapsibleTrigger>
        需要通用估算时
        <ChevronDown aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-2">
        <p className="detail-scope">{fallback.notice}</p>
        <Button
          size="sm"
          variant="outline"
          aria-pressed={acceptProxy}
          onClick={() => setAcceptProxy(!acceptProxy)}
        >
          {acceptProxy ? "收起通用粗估" : "接受通用粗估"}
        </Button>
        {acceptProxy && (
          <div className="space-y-2" aria-live="polite">
            <p className="nutrition-basis">
              {fallback.per_package
                ? `整桶参考估算 · 干态 ${fallback.per_package.grams} 克`
                : food.kind === "branded_food"
                  ? "同类食物粗估 · 每100g · 非该品牌官方数据"
                  : "同类食物粗估 · 每100g · 非该食品实测"}
            </p>
            <Values
              values={fallback.per_package?.nutrients ?? fallback.per_100g}
            />
            {fallback.per_package && (
              <>
                <p className="nutrition-basis">每 100 克干品参考</p>
                <Values values={fallback.per_100g} />
              </>
            )}
            {safeExternalURL(fallback.source.url) && (
              <a
                className="nutrition-source"
                href={fallback.source.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                通用参考来源
                <ExternalLink aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function GenericValue({ food }: { food: FoodReference }) {
  const n = food.nutrition;
  const source = safeExternalURL(n.source?.url);
  return (
    <div className="space-y-3" aria-label={food.name}>
      {n.status === "reference" ? (
        <>
          <p className="nutrition-basis">USDA 通用参考 · 每100g</p>
          <Values values={n.per_100g} />
          <AdditionalNutrients data={n.additional_nutrients} />
        </>
      ) : (
        <p className="nutrition-heading">直接营养参考待补充</p>
      )}
      <p className="detail-scope">{n.scope}</p>
      {source && (
        <a
          className="nutrition-source"
          href={source}
          target="_blank"
          rel="noopener noreferrer"
        >
          USDA 营养来源
          <ExternalLink aria-hidden="true" />
        </a>
      )}
      <ProxyValue food={food} />
    </div>
  );
}

function BrandValue({
  food,
  showName = true,
}: {
  food: FoodReference;
  showName?: boolean;
}) {
  const amountId = useId();
  const n = food.nutrition;
  const baseMl = n.per_serving?.milliliters;
  const [amount, setAmount] = useState(String(baseMl ?? 1));
  const quantity = amount.trim() ? Number(amount) : NaN;
  const count = quantity / (baseMl ?? 1);
  const valid = Number.isFinite(count) && count > 0;
  const result = valid
    ? calculateFoodServings(food, count, {
        confirmedFoodId: food.id,
        brand: food.brand,
        market: food.market,
      })
    : null;
  const sourceURL = safeExternalURL(n.source?.url);
  return (
    <div className="space-y-3" aria-label={food.name}>
      <p className="text-sm text-muted-foreground">
        {food.market === "HK" ? "中国香港" : "中国大陆"} · 插画为通用外观示意
      </p>
      {showName && <h4 className="font-semibold">{food.name}</h4>}
      {n.method === "official_label" && n.per_serving ? (
        <>
          <p className="nutrition-basis">
            {baseMl
              ? `官方每 ${baseMl} 毫升参考`
              : `官方每份参考 · ${n.per_serving.label}`}
          </p>
          <Values values={n.per_serving.nutrients} />
          <div className="flex items-center gap-3">
            <Label htmlFor={amountId}>
              {baseMl ? "饮用量（毫升）" : "食用份数"}
            </Label>
            <Input
              id={amountId}
              type="number"
              className="max-w-24"
              min="0"
              step="any"
              value={amount}
              aria-invalid={!valid || result?.status === "fallback"}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          {!valid || result?.status === "fallback" ? (
            <p role="alert" className="text-sm">
              {baseMl
                ? "请输入大于0且可计算的有效毫升数。"
                : "请输入大于0且可计算的有效份数。"}
            </p>
          ) : (
            count !== 1 &&
            result && (
              <div aria-live="polite">
                <p className="nutrition-basis">
                  {baseMl ? `${quantity} 毫升营养参考` : `${count}份营养参考`}
                </p>
                <Values values={result.nutrients} />
              </div>
            )
          )}
          <p className="detail-scope">{n.scope}</p>
          <p className="text-sm text-muted-foreground">
            资料版本：
            {n.source?.publication_date ??
              n.source?.retrieved_at?.slice(0, 10)}{" "}
            · 克数未核实，每100g暂无数据。
          </p>
          {sourceURL && (
            <a
              className="nutrition-source"
              href={sourceURL}
              target="_blank"
              rel="noopener noreferrer"
            >
              官方营养来源
              <ExternalLink aria-hidden="true" />
            </a>
          )}
        </>
      ) : (
        <>
          <p className="nutrition-heading">官方营养待补充</p>
          <p className="detail-scope">{n.scope}</p>
        </>
      )}
      <ProxyValue food={food} />
    </div>
  );
}

function ReferenceGroup({
  foods,
  query,
  branded,
}: {
  foods: FoodReference[];
  query: string;
  branded: boolean;
}) {
  const selectId = useId();
  const [selected, setSelected] = useState(
    () =>
      foods.find((food) => normalize(food.name).includes(normalize(query)))
        ?.id ?? foods[0]?.id,
  );
  const current = foods.find((food) => food.id === selected) ?? foods[0];
  if (!current) return null;
  const title = branded ? "品牌产品营养" : "同类食品营养参考";
  return (
    <section className="recipe-details space-y-4" aria-label={title}>
      <h3 className="text-xl font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">
        {branded
          ? "按品牌、地区和规格核对，以下数值独立于上方通用食品或家庭配方。"
          : "这些食品共用同一张示意图。请按实际食品类型和配料选择营养参考。"}
      </p>
      <div className="space-y-2">
        <Label htmlFor={selectId}>
          {branded ? "选择品牌产品" : "选择食品类型"}
        </Label>
        <Select value={current.id} onValueChange={setSelected}>
          <SelectTrigger id={selectId} className="h-10 w-full min-w-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectGroup>
              {foods.map((food) => (
                <SelectItem key={food.id} value={food.id}>
                  {food.name}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      {branded ? (
        <BrandValue key={current.id} food={current} />
      ) : (
        <GenericValue key={current.id} food={current} />
      )}
    </section>
  );
}

export function FoodReferencesPanel({
  foods = [],
  query,
  foodId,
}: {
  foods?: FoodReference[];
  query: string;
  foodId?: string;
}) {
  const brands = foods.filter((food) => food.kind === "branded_food");
  if (foodId) {
    const food = brands.find((entry) => entry.id === foodId);
    if (!food) return null;
    return (
      <section className="recipe-details space-y-4" aria-label="品牌产品营养">
        <h3 className="text-xl font-semibold">品牌产品营养</h3>
        <BrandValue key={food.id} food={food} showName={false} />
      </section>
    );
  }
  const generics = foods.filter((food) => food.kind === "generic_food");
  return (
    <>
      {(generics.length > 1 || generics.some((food) => food.fallback)) && (
        <ReferenceGroup foods={generics} query={query} branded={false} />
      )}
      {brands.length > 0 && (
        <ReferenceGroup foods={brands} query={query} branded />
      )}
    </>
  );
}
