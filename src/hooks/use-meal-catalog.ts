import { useEffect, useState } from "react";
import { createMealLoader } from "@/lib/meal-catalog";
import { getCatalogURL } from "@/lib/catalog";
import { useCatalogStore } from "@/stores/catalog-store";
import type { MealCatalog } from "@/lib/meal-planner.mjs";

const load = createMealLoader();
export function useMealCatalog() {
  const catalog = useCatalogStore((state) => state.catalog);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    catalog: typeof catalog;
    attempt: number;
    data?: MealCatalog;
  }>();
  useEffect(() => {
    let current = true;
    load(getCatalogURL(), catalog).then(
      (data) => {
        if (current) setState({ catalog, attempt, data });
      },
      () => {
        if (current) setState({ catalog, attempt });
      },
    );
    return () => {
      current = false;
    };
  }, [catalog, attempt]);
  const result =
    state?.catalog === catalog && state?.attempt === attempt
      ? state
      : undefined;
  return {
    data: result?.data,
    failed: !!result && !result.data,
    retry: () => setAttempt((n) => n + 1),
  };
}
