import type { MealCatalog } from "./meal-planner.mjs";

export function parseMealCatalog(value: unknown): MealCatalog {
  const data = value as Partial<MealCatalog> | null;
  if (
    data?.schema_version !== 1 ||
    !data.version ||
    !data.nutrition_version ||
    !data.items ||
    !data.scenes ||
    !Array.isArray(data.meals)
  )
    throw new Error("Unsupported meal catalog");
  return data as MealCatalog;
}
async function fetchMeals(url: URL) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    credentials: "omit",
  });
  if (!response.ok) throw new Error("Meal catalog unavailable");
  return parseMealCatalog(await response.json());
}
export function createMealLoader() {
  let cached: { key: string; pending: Promise<MealCatalog> } | undefined;
  return (base: URL, version?: string) => {
    const url = new URL("meals/index.json", base);
    const key = JSON.stringify([url.href, version]);
    if (cached?.key === key) return cached.pending;
    const pending = fetchMeals(url);
    cached = { key, pending };
    const clear = () => {
      if (cached?.pending === pending) cached = undefined;
    };
    pending.then(() => {
      if (!version) clear();
    }, clear);
    return pending;
  };
}
