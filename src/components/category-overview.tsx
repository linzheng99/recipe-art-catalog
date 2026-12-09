import { ArrowUpRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import covers from "@/lib/category-cover-assets.json";
import {
  categories,
  galleryCards,
  hasServingMeal,
  matchesCategory,
} from "@/lib/catalog";
import { siteURL } from "@/lib/site-navigation";
import { useCatalogStore } from "@/stores/catalog-store";

const groups = [
  {
    id: "dishes",
    label: "按菜品浏览",
    tiles: ["meat_dish", "vegetable_dish", "aquatic", "staple", "soup"],
  },
  {
    id: "foods",
    label: "食品与饮品",
    tiles: ["fruit", "dessert", "drink", "nuts", "condiment", "semi-finished"],
  },
  {
    id: "collections",
    label: "常用专题",
    tiles: ["breakfast", "simple_vegetables", "one_serving"],
  },
] as const;

export function CategoryOverview() {
  const catalog = useCatalogStore((state) => state.catalog);
  const status = useCatalogStore((state) => state.status);
  const load = useCatalogStore((state) => state.load);
  const cards = catalog ? galleryCards(catalog.artworks) : null;
  const all = siteURL("catalog/");

  return (
    <div className="category-overview wrap">
      <div className="browse-heading">
        <h1 id="category-title">菜谱分类</h1>
        <Button variant="outline" asChild>
          <a href={all.href}>
            全部菜品 <ArrowUpRight aria-hidden="true" />
          </a>
        </Button>
      </div>
      {status === "error" && (
        <div className="category-error" role="alert">
          <p>暂时无法载入分类数量。</p>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw aria-hidden="true" /> 重新加载
          </Button>
        </div>
      )}
      {groups.map(({ id, label, tiles }) => (
        <section className="category-group" key={id} aria-labelledby={id}>
          <h2 id={id}>{label}</h2>
          <ul
            className="category-grid"
            data-group={id}
            aria-busy={status === "loading" || status === "idle"}
          >
            {tiles.map((category) => {
              const serving = category === "one_serving";
              const url = new URL(all);
              if (serving) url.searchParams.set("serving", "catalog");
              else url.searchParams.set("category", category);
              const matches = cards?.filter((card) =>
                serving
                  ? hasServingMeal(card)
                  : matchesCategory(card, category),
              );
              const cover = covers[category];
              const small = siteURL(cover["256"]).href;
              const large = siteURL(cover["512"]).href;
              return (
                <li key={category}>
                  <a className="category-tile" href={url.href}>
                    <span className="category-cover">
                      <img
                        src={small}
                        srcSet={
                          id === "dishes"
                            ? `${small} 1x, ${large} 2x`
                            : undefined
                        }
                        alt=""
                        width={256}
                        height={256}
                        loading={id === "dishes" ? "eager" : "lazy"}
                        decoding="async"
                      />
                    </span>
                    <span className="category-caption">
                      <span>
                        <strong>
                          {serving ? "一人餐" : categories[category]}
                        </strong>
                        {matches && <small>{matches.length} 项</small>}
                      </span>
                      <ArrowUpRight aria-hidden="true" size={17} />
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
