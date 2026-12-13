import { MealFilters } from "./meals/meal-filters";
import { MealGallery } from "./meals/meal-gallery";
import { useMealCatalog } from "@/hooks/use-meal-catalog";
import { Button } from "@/components/ui/button";
export function MealPlans() {
  const { data, failed, retry } = useMealCatalog();
  return (
    <section
      id="meals"
      aria-labelledby="meal-title"
      className="wrap grid gap-5 py-12"
    >
      <div className="section-heading">
        <h1 id="meal-title">日常餐食搭配</h1>
        <p>
          按场景选餐，调整份量或换配菜。插画展示默认搭配，准备时间按食材到手后计算。
        </p>
      </div>
      {failed && (
        <div role="alert" className="flex items-center gap-2">
          餐食目录加载失败。
          <Button variant="outline" onClick={retry}>
            重试餐食目录
          </Button>
        </div>
      )}
      {!failed && !data && <p role="status">正在加载餐食搭配…</p>}

      {data && (
        <MealFilters key={data.version} data={data}>
          {(matches) => <MealGallery matches={matches} data={data} />}
        </MealFilters>
      )}
    </section>
  );
}
