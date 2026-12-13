import { getCatalogURL } from "@/lib/catalog";
import type { MealPlan } from "@/lib/meal-planner.mjs";
export const heatLabels = {
  none: "无需加热",
  microwave: "微波复热",
  stove: "需要开火",
};
export const methods = {
  home_recipe: "家庭配方参考",
  canteen_estimate: "食堂通用估算",
  takeaway_estimate: "外卖通用估算",
  packaged_estimate: "通用包装食品估算",
  brand_serving_mix: "品牌官方规格与配菜估算",
};
export function mealArtworkURLs(plan: MealPlan) {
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

export function MealIllustration({ plan }: { plan: MealPlan }) {
  const urls = mealArtworkURLs(plan);
  if (!urls) return null;
  return (
    <img
      src={urls["256"]}
      srcSet={`${urls["256"]} 256w, ${urls["512"]} 512w`}
      sizes="(min-width: 1280px) 282px, (min-width: 1100px) 25vw, (min-width: 768px) 33vw, 50vw"
      width={256}
      height={256}
      alt={`${plan.name}整餐插画`}
      loading="lazy"
      decoding="async"
    />
  );
}
