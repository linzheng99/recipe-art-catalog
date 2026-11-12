import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";
import { ArtworkDialog, ArtworkDownloads } from "@/components/artwork-dialog";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { copyAddress } from "@/lib/clipboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getCatalogURL, safeExternalURL } from "@/lib/catalog";
import {
  allergenLabels,
  calculateMeal,
  matchesMeal,
} from "@/lib/meal-planner.mjs";
import type {
  Allergen,
  MealCatalog,
  MealChanges,
  MealPlan,
} from "@/lib/meal-planner.mjs";

const heatLabels = {
  none: "无需加热",
  microwave: "微波复热",
  stove: "需要开火",
};
const methods = {
  home_recipe: "家庭配方参考",
  canteen_estimate: "食堂通用估算",
  takeaway_estimate: "外卖通用估算",
  packaged_estimate: "通用包装食品估算",
  brand_serving_mix: "品牌官方规格与配菜估算",
};
const roles = {
  staple: "主食",
  protein: "蛋白质食物",
  produce: "蔬果",
  drink: "饮品",
  dairy: "乳品",
  side: "配菜",
  sauce: "另配酱汁",
  oil: "食用油",
};
const selectClass =
  "min-h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground";
const nutrients = [
  ["energy_kcal", "热量", "kcal"],
  ["protein_g", "蛋白质", "g"],
  ["carbohydrate_g", "碳水", "g"],
  ["fat_g", "脂肪", "g"],
  ["sodium_mg", "钠", "mg"],
  ["fiber_g", "膳食纤维", "g"],
] as const;

function mealArtworkURLs(plan: MealPlan) {
  const variants = plan.artwork?.variants;
  if (!variants) return null;
  const small = variants["256"].path;
  const large = variants["512"].path;
  if (
    !/^assets\/food-artwork\/meal-[a-z0-9-]+\.[a-f0-9]{16}\.256\.webp$/.test(
      small,
    ) ||
    !/^assets\/food-artwork\/meal-[a-z0-9-]+\.[a-f0-9]{16}\.512\.webp$/.test(
      large,
    )
  )
    return null;
  const site = getCatalogURL();
  return { "256": new URL(small, site).href, "512": new URL(large, site).href };
}

function MealIllustration({ plan }: { plan: MealPlan }) {
  const urls = mealArtworkURLs(plan);
  if (!urls) return null;
  return (
    <img
      className="size-22 shrink-0 rounded-lg bg-muted object-contain p-1 sm:size-30"
      src={urls["256"]}
      srcSet={`${urls["256"]} 256w, ${urls["512"]} 512w`}
      sizes="(min-width: 640px) 120px, 88px"
      width={256}
      height={256}
      alt={`${plan.name}整餐插画`}
      loading="lazy"
      decoding="async"
    />
  );
}

function MealDetail({
  plan,
  items,
  scene,
  restoreFocus,
}: {
  plan: MealPlan;
  items: MealCatalog["items"];
  scene: string;
  restoreFocus: () => void;
}) {
  const [changes, setChanges] = useState<MealChanges>({});
  const [half, setHalf] = useState(false);
  let result;
  try {
    result = calculateMeal(plan, items, changes, half ? 0.5 : 1);
  } catch {
    result = null;
  }

  const urls = mealArtworkURLs(plan);
  return (
    <ArtworkDialog
      title={plan.name}
      description={plan.member_note}
      preview={
        urls && (
          <img
            src={urls["512"]}
            width={512}
            height={512}
            alt={`${plan.name}整餐插画`}
          />
        )
      }
      restoreFocus={restoreFocus}
      summary={
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge variant="secondary">{scene}</Badge>
            <Badge variant="secondary">{methods[plan.method]}</Badge>
          </div>
          <p className="text-muted-foreground">
            {plan.channel} · {heatLabels[plan.heat]} · 约 {plan.prep_minutes}{" "}
            分钟
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={half ? "outline" : "secondary"}
              aria-pressed={!half}
              onClick={() => setHalf(false)}
            >
              整份
            </Button>
            <Button
              size="sm"
              variant={half ? "secondary" : "outline"}
              aria-pressed={half}
              onClick={() => setHalf(true)}
            >
              半份
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setChanges({});
                setHalf(false);
              }}
            >
              恢复默认份量
            </Button>
          </div>
          {half && (
            <p className="text-sm text-muted-foreground">
              下方用量仍按整份编辑，营养结果按各项的一半计算。
            </p>
          )}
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
          {urls && plan.artwork && (
            <>
              <ArtworkDownloads
                name={`meal-${plan.id}`}
                variants={plan.artwork.variants}
                url={(size) => urls[size]}
              />
              <Button
                className="justify-self-start"
                variant="ghost"
                onClick={() => void copyAddress(urls["256"])}
              >
                <Copy aria-hidden="true" />
                复制图片地址
              </Button>
            </>
          )}
        </div>
      }
    >
      <section
        className="mt-6 grid gap-3"
        aria-labelledby="meal-ingredients-heading"
      >
        <h3 className="text-base font-semibold" id="meal-ingredients-heading">
          食材用量与来源
        </h3>
        <ul className="grid gap-3">
          {plan.slots.map((slot) => {
            const itemId = changes[slot.id]?.item_id ?? slot.item_id;
            const item = items[itemId];
            const choices = [slot, ...slot.alternatives];
            const amount =
              changes[slot.id]?.amount ??
              choices.find((choice) => choice.item_id === itemId)?.amount ??
              slot.amount;
            return (
              <li
                key={slot.id}
                className="grid gap-2 border-b border-border pb-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {choices.length > 1 ? (
                    <label className="grid gap-1 text-sm">
                      {roles[slot.role]}
                      <select
                        className={selectClass}
                        value={itemId}
                        onChange={(event) =>
                          setChanges({
                            ...changes,
                            [slot.id]: { item_id: event.target.value },
                          })
                        }
                      >
                        {choices.map((choice) => (
                          <option key={choice.item_id} value={choice.item_id}>
                            {items[choice.item_id].name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <p className="text-sm">
                      {roles[slot.role]} · {item.name}
                    </p>
                  )}
                  <label className="grid gap-1 text-sm">
                    {roles[slot.role]}
                    {item.unit === "g" ? "克数" : "份数"}
                    <Input
                      className="w-24"
                      type="number"
                      min={slot.optional ? 0 : item.unit === "g" ? 0.1 : 1}
                      max={item.unit === "g" ? 3000 : 10}
                      step={item.unit === "g" ? "any" : "1"}
                      value={Number.isNaN(amount) ? "" : amount}
                      onChange={(event) =>
                        setChanges({
                          ...changes,
                          [slot.id]: {
                            item_id: itemId,
                            amount: event.target.valueAsNumber,
                          },
                        })
                      }
                    />
                  </label>
                  {slot.optional && amount !== 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setChanges({
                          ...changes,
                          [slot.id]: { item_id: itemId, amount: 0 },
                        })
                      }
                    >
                      去掉{roles[slot.role]}
                    </Button>
                  )}
                </div>
                {item.serving_label && (
                  <p className="text-xs text-muted-foreground">
                    每份规格 {item.serving_label} ·{" "}
                    {item.serving_g === null
                      ? "克重未核实"
                      : `${item.serving_g} g`}
                  </p>
                )}
                <details className="text-sm">
                  <summary className="cursor-pointer">配料与营养来源</summary>
                  <p>
                    {item.ingredients.length
                      ? item.ingredients.join("、")
                      : "配料待核对"}
                  </p>
                  <p>{item.scope}</p>
                  {safeExternalURL(item.source.url) && (
                    <a
                      href={item.source.url}
                      className="underline"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {item.source.name} · {item.source.version}
                    </a>
                  )}
                </details>
              </li>
            );
          })}
        </ul>
      </section>
    </ArtworkDialog>
  );
}

export function MealPlans() {
  const [data, setData] = useState<MealCatalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [requested, setRequested] = useState(false);
  const [scene, setScene] = useState("");
  const [noHeat, setNoHeat] = useState(false);
  const [minutes, setMinutes] = useState("");
  const [protein, setProtein] = useState("");
  const [allergen, setAllergen] = useState<Allergen | "">("");
  const [active, setActive] = useState<string | null>(null);
  const section = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const activePlan = data?.meals.find((plan) => plan.id === active);
  const loading = useRef(false);
  async function load() {
    if (loading.current) return;
    loading.current = true;
    setRequested(true);
    setFailed(false);
    try {
      const url = new URL("meals/index.json", getCatalogURL());
      const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error("Meal catalog unavailable");
      const catalog = await response.json();
      if (
        catalog.schema_version !== 1 ||
        !catalog.items ||
        !catalog.scenes ||
        !Array.isArray(catalog.meals)
      )
        throw new Error("Unsupported meal catalog");
      setData(catalog);
    } catch {
      setFailed(true);
    } finally {
      loading.current = false;
    }
  }
  useEffect(() => {
    const element = section.current;
    if (!element) return;
    // React 挂载前浏览器可能已尝试定位片段，直达链接需主动打开目录。
    if (location.hash === "#meals") {
      element.scrollIntoView();
      void load();
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          void load();
        }
      },
      { rootMargin: "180px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const matches = data?.meals.filter((plan) =>
    matchesMeal(plan, plan.default_portion, {
      scene,
      heat: noHeat ? "none" : undefined,
      maxMinutes: minutes === "" ? undefined : Number(minutes),
      minProtein: protein === "" ? undefined : Number(protein),
      excludeDeclaredAllergen: allergen || undefined,
    }),
  );
  return (
    <section
      ref={section}
      id="meals"
      aria-labelledby="meal-title"
      className="wrap grid gap-5 py-12"
    >
      <div className="section-heading">
        <h2 id="meal-title">日常餐食搭配</h2>
        <p>
          按场景选餐，调整份量或换配菜。插画展示默认搭配，准备时间按食材到手后计算。
        </p>
      </div>
      {failed && (
        <div role="alert" className="flex items-center gap-2">
          餐食目录加载失败。
          <Button variant="outline" onClick={() => void load()}>
            重试餐食目录
          </Button>
        </div>
      )}
      {requested && !failed && !data && <p role="status">正在加载餐食搭配…</p>}
      {data && (
        <>
          <div
            className="flex flex-wrap items-end gap-3"
            role="group"
            aria-label="餐食筛选"
          >
            <label className="grid gap-1 text-sm">
              用餐场景
              <select
                className={selectClass}
                value={scene}
                onChange={(event) => setScene(event.target.value)}
              >
                <option value="">全部场景</option>
                {Object.entries(data.scenes).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <Button
              size="sm"
              variant={noHeat ? "secondary" : "outline"}
              aria-pressed={noHeat}
              onClick={() => setNoHeat(!noHeat)}
            >
              无需加热
            </Button>
            <label className="grid gap-1 text-sm">
              最多准备分钟
              <Input
                className="w-28"
                type="number"
                min="0"
                step="1"
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm">
              每份最低蛋白质（g）
              <Input
                className="w-40"
                type="number"
                min="0"
                step="any"
                value={protein}
                onChange={(event) => setProtein(event.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm">
              排除已列配方中的过敏原
              <select
                className={selectClass}
                value={allergen}
                onChange={(event) =>
                  setAllergen(event.target.value as Allergen | "")
                }
              >
                <option value="">不限</option>
                {Object.entries(allergenLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {allergen && (
            <p className="text-sm text-muted-foreground">
              此筛选排除实际配料待核对的餐食。交叉接触仍需确认。
            </p>
          )}
          {matches?.length === 0 && (
            <p role="status">没有符合当前条件的餐食。</p>
          )}
          <Dialog
            open={Boolean(activePlan)}
            onOpenChange={(open) => {
              if (!open) setActive(null);
            }}
          >
            <ul className="grid gap-3">
              {matches?.map((plan) => (
                <li
                  key={plan.id}
                  className="grid gap-3 rounded-lg border border-border p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <MealIllustration plan={plan} />
                      <div className="grid min-w-0 gap-1">
                        <h3 className="font-semibold">{plan.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {data.scenes[plan.scene]} · {plan.channel} ·{" "}
                          {heatLabels[plan.heat]} · 约 {plan.prep_minutes} 分钟
                        </p>
                        <p className="text-sm">
                          {methods[plan.method]} ·{" "}
                          {plan.default_portion.nutrients.energy_kcal === null
                            ? "热量未知"
                            : `每份约 ${Math.round(plan.default_portion.nutrients.energy_kcal)} kcal`}{" "}
                          · 蛋白质{" "}
                          {plan.default_portion.nutrients.protein_g === null
                            ? "未知"
                            : `${plan.default_portion.nutrients.protein_g.toFixed(1)} g`}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-haspopup="dialog"
                      onClick={(event) => {
                        trigger.current = event.currentTarget;
                        setActive(plan.id);
                      }}
                    >
                      查看餐食详情
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            {activePlan && (
              <MealDetail
                key={activePlan.id}
                plan={activePlan}
                scene={data.scenes[activePlan.scene]}
                items={data.items}
                restoreFocus={() => trigger.current?.focus()}
              />
            )}
          </Dialog>
        </>
      )}
    </section>
  );
}
