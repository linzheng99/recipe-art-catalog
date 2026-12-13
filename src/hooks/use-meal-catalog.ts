import { useEffect, useState } from "react";
import { createMealLoader } from "@/lib/meal-catalog";
import { getCatalogURL } from "@/lib/catalog";
import { useCatalogStore } from "@/stores/catalog-store";
import type { MealCatalog } from "@/lib/meal-planner.mjs";

const load = createMealLoader();
export function useMealCatalog() {
  const version = useCatalogStore((state) => state.catalog?.version);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    version?: string;
    attempt: number;
    data?: MealCatalog;
  }>();
  useEffect(() => {
    let current = true;
    load(getCatalogURL(), version).then(
      (data) => {
        if (current) setState({ version, attempt, data });
      },
      () => {
        if (current) setState({ version, attempt });
      },
    );
    return () => {
      current = false;
    };
  }, [version, attempt]);
  const result =
    state?.version === version && state?.attempt === attempt
      ? state
      : undefined;
  return {
    data: result?.data,
    failed: !!result && !result.data,
    retry: () => setAttempt((n) => n + 1),
  };
}
