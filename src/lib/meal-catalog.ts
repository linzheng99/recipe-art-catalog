import type { Catalog } from "./catalog-types";
import type { MealCatalog } from "./meal-planner.mjs";
import {
  decodeMealCatalog,
  validateMealDescriptor,
  type MealDescriptor,
} from "./meal-integrity.mjs";

type Manifest = Pick<Catalog, "version" | "meal_catalog" | "nutrition_catalog">;
const request = (url: URL) =>
  fetch(url, {
    signal: AbortSignal.timeout(10000),
    credentials: "omit",
    cache: "no-cache",
  });

// 独立打开整餐页只需小描述文件，不加载整个图鉴。老站点 404 时仍验证整餐内容版本。
async function standaloneDescriptor(base: URL) {
  const response = await request(new URL("meals/descriptor.json", base));
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error("Meal descriptor unavailable");
  const descriptor = await response.json();
  validateMealDescriptor(descriptor, descriptor?.nutrition_version);
  return descriptor;
}

async function fetchMeals(
  url: URL,
  descriptor?: MealDescriptor,
  nutritionVersion?: string,
) {
  const response = await request(url);
  if (!response.ok) throw new Error("Meal catalog unavailable");
  return decodeMealCatalog(
    await response.arrayBuffer(),
    descriptor,
    nutritionVersion,
  );
}

export function createMealLoader() {
  let cached: { key: string; pending: Promise<MealCatalog> } | undefined;
  let discovery:
    { url: string; pending: Promise<MealDescriptor | undefined> } | undefined;
  function discover(base: URL) {
    if (discovery?.url === base.href) return discovery.pending;
    const pending = standaloneDescriptor(base);
    discovery = { url: base.href, pending };
    const clear = () => {
      if (discovery?.pending === pending) discovery = undefined;
    };
    pending.then(clear, clear);
    return pending;
  }
  return async (base: URL, catalog: Manifest | null) => {
    const descriptor = catalog ? catalog.meal_catalog : await discover(base);
    const nutritionVersion = catalog
      ? catalog.nutrition_catalog?.version
      : descriptor?.nutrition_version;
    if (descriptor !== undefined)
      validateMealDescriptor(descriptor, nutritionVersion);
    const url = new URL("meals/index.json", base);
    const key = JSON.stringify([
      url.href,
      catalog?.version,
      nutritionVersion,
      descriptor,
    ]);
    if (cached?.key === key) return cached.pending;
    const pending = fetchMeals(url, descriptor, nutritionVersion);
    cached = { key, pending };
    const clear = () => {
      if (cached?.pending === pending) cached = undefined;
    };
    pending.then(() => {
      if (!descriptor) clear();
    }, clear);
    return pending;
  };
}
