import { servingCaption } from "@/lib/nutrition-options";
import { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowDown,
  ChevronDown,
  LayoutGrid,
  RefreshCw,
  Search,
  SearchX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog } from "@/components/ui/dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ArtworkImage } from "@/components/artwork-image";
import { ArtworkDetail } from "@/components/artwork-detail";
import {
  categories,
  filterArtworks,
  galleryCards,
  hasServingMeal,
  matchesCategory,
} from "@/lib/catalog";
import { siteURL } from "@/lib/site-navigation";
import { useCatalogStore } from "@/stores/catalog-store";
import { useDishNavigation } from "@/hooks/use-dish-navigation";

const MotionButton = motion.create(Button);

export function CatalogSection() {
  const catalog = useCatalogStore((state) => state.catalog);
  const status = useCatalogStore((state) => state.status);
  const query = useCatalogStore((state) => state.query);
  const category = useCatalogStore((state) => state.category);
  const difficulty = useCatalogStore((state) => state.difficulty);
  const servingSort = useCatalogStore((state) => state.servingSort);
  const shown = useCatalogStore((state) => state.shown);
  const selectedKey = useCatalogStore((state) => state.selectedKey);
  const setQuery = useCatalogStore((state) => state.setQuery);
  const setCategory = useCatalogStore((state) => state.setCategory);
  const setDifficulty = useCatalogStore((state) => state.setDifficulty);
  const setServingSort = useCatalogStore((state) => state.setServingSort);
  const resetFilters = useCatalogStore((state) => state.resetFilters);
  const select = useDishNavigation();
  const showMore = useCatalogStore((state) => state.showMore);
  const load = useCatalogStore((state) => state.load);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const search = useRef<HTMLInputElement | null>(null);
  const categoryTrigger = useRef<HTMLButtonElement | null>(null);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const cards = useMemo(() => galleryCards(catalog?.artworks ?? []), [catalog]);
  const filtered = filterArtworks(cards, query, category, difficulty);
  const matches = servingSort ? filtered.filter(hasServingMeal) : filtered;
  if (servingSort === "energy_kcal" || servingSort === "protein_g") {
    const descending = servingSort === "protein_g";
    matches.sort((first, second) => {
      const a = first.nutrition.per_serving?.nutrients[servingSort];
      const b = second.nutrition.per_serving?.nutrients[servingSort];
      if (a == null) return b == null ? 0 : 1;
      if (b == null) return -1;
      return descending ? b - a : a - b;
    });
  }
  const hasFilters =
    query.trim() !== "" ||
    category !== "all" ||
    difficulty !== "all" ||
    servingSort !== null;
  const clearFilters = () => {
    resetFilters();
    search.current?.focus();
  };
  const selected = cards.find((item) => item.key === selectedKey);
  const selectedArtwork =
    selected?.product?.artwork ??
    selected ??
    catalog?.artworks.find((item) => item.key === selectedKey);
  const filters = [
    ["all", "全部菜品"],
    ...Object.entries(categories).filter(([key]) =>
      catalog?.artworks.some((item) => matchesCategory(item, key)),
    ),
  ];
  const loading = status === "idle" || status === "loading";
  const categoryLabel = categories[category] ?? "全部菜品";

  return (
    <section
      className="catalog-section wrap"
      id="catalog"
      aria-labelledby="catalog-title"
    >
      <div className="browse-heading">
        <h1 id="catalog-title">菜谱图鉴</h1>
        <Button variant="outline" asChild>
          <a href={siteURL("categories/").href}>
            <LayoutGrid aria-hidden="true" /> 返回分类
          </a>
        </Button>
      </div>
      <div className="query-bar catalog-query">
        <div className="catalog-toolbar">
          <div className="search-field">
            <Label className="sr-only" htmlFor="search">
              搜索菜名、别称、拼音或首字母
            </Label>
            <Search aria-hidden="true" />
            <Input
              className="pl-10"
              ref={search}
              id="search"
              type="search"
              value={query}
              placeholder="菜名、别称或拼音，如：番茄 / fqcd"
              aria-describedby="search-help"
              autoComplete="off"
              onChange={(event) => setQuery(event.target.value)}
              disabled={status !== "ready"}
            />
          </div>
          <span className="result-count" role="status" aria-live="polite">
            {loading
              ? "正在打开图鉴…"
              : status === "error"
                ? "目录加载失败"
                : `${matches.length} 道菜品`}
          </span>
        </div>
        <p className="search-help" id="search-help">
          支持全拼和首字母，多个关键词用空格分开。
        </p>
        {catalog && (
          <Collapsible
            open={categoryPickerOpen}
            onOpenChange={setCategoryPickerOpen}
          >
            <div className="category-picker">
              <span>{categoryLabel}</span>
              <CollapsibleTrigger asChild>
                <Button ref={categoryTrigger} size="sm" variant="outline">
                  切换分类 <ChevronDown aria-hidden="true" />
                </Button>
              </CollapsibleTrigger>
            </div>
            <CollapsibleContent
              forceMount
              className="filters category-options"
              role="group"
              aria-label="菜品分类"
            >
              {filters.map(([key, label]) => (
                <Button
                  key={key}
                  size="sm"
                  variant={category === key ? "default" : "ghost"}
                  aria-pressed={category === key}
                  onClick={() => {
                    if (category !== key) {
                      setCategory(key);
                      window.scrollTo({ top: 0, behavior: "instant" });
                    }
                    if (categoryPickerOpen) {
                      setCategoryPickerOpen(false);
                      categoryTrigger.current?.focus();
                    }
                  }}
                >
                  {label}
                </Button>
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}
        {status === "ready" && (
          <div className="difficulty-filters">
            <div className="filters" role="group" aria-label="烹饪难度">
              <span className="filter-label">烹饪难度</span>
              {["all", "1", "2", "3", "4", "5"].map((level) => (
                <Button
                  key={level}
                  size="sm"
                  variant={difficulty === level ? "default" : "ghost"}
                  aria-pressed={difficulty === level}
                  onClick={() => setDifficulty(level)}
                >
                  {level === "all" ? "全部难度" : `${level} 星`}
                </Button>
              ))}
            </div>
            {hasFilters && (
              <Button size="sm" variant="ghost" onClick={clearFilters}>
                重置筛选
              </Button>
            )}
            <p className="search-help">
              难度取自原菜谱；同一插画对应多篇菜谱时，任一篇符合即可。
            </p>
            {catalog?.artworks.some(hasServingMeal) && (
              <div className="filters" role="group" aria-label="一人餐">
                <Button
                  size="sm"
                  variant={servingSort ? "default" : "ghost"}
                  aria-pressed={servingSort !== null}
                  onClick={() => setServingSort(servingSort ? null : "catalog")}
                >
                  一人餐
                </Button>
                {servingSort && (
                  <>
                    <Button
                      size="sm"
                      variant={
                        servingSort === "energy_kcal" ? "secondary" : "ghost"
                      }
                      aria-pressed={servingSort === "energy_kcal"}
                      onClick={() => setServingSort("energy_kcal")}
                    >
                      每份热量从低到高
                    </Button>
                    <Button
                      size="sm"
                      variant={
                        servingSort === "protein_g" ? "secondary" : "ghost"
                      }
                      aria-pressed={servingSort === "protein_g"}
                      onClick={() => setServingSort("protein_g")}
                    >
                      每份蛋白质从高到低
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
      {loading && (
        <div className="gallery" aria-label="正在读取插画目录" aria-busy="true">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index}>
              <Skeleton className="skeleton-image" />
              <Skeleton className="mt-4 h-4 w-24" />
            </div>
          ))}
        </div>
      )}
      {status === "error" && (
        <div className="catalog-message" role="alert">
          <RefreshCw aria-hidden="true" />
          <p>图鉴暂时没有打开，请检查网络后重试。</p>
          <Button variant="outline" onClick={() => void load()}>
            重新加载
          </Button>
        </div>
      )}
      {status === "ready" && matches.length === 0 && (
        <div className="catalog-message" role="status">
          <SearchX aria-hidden="true" />
          <p>暂时没有找到这道菜，试试别称或其他分类吧。</p>
          <Button variant="outline" onClick={clearFilters}>
            清除筛选
          </Button>
        </div>
      )}
      <Dialog
        open={Boolean(selectedArtwork)}
        onOpenChange={(open) => {
          if (!open) select(null);
        }}
      >
        {status === "ready" && (
          <div className="gallery" aria-label="菜品插画">
            {matches.slice(0, shown).map((item) => {
              const portion = item.nutrition.per_serving?.nutrients;
              return (
                <MotionButton
                  key={item.key}
                  type="button"
                  variant="ghost"
                  className="food-card block h-auto w-full rounded-xl border-0 p-0 text-left font-normal whitespace-normal transition-none hover:bg-transparent dark:hover:bg-transparent"
                  aria-label={`查看${item.name}插画详情`}
                  aria-haspopup="dialog"
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={(event) => {
                    trigger.current = event.currentTarget;
                    select(item.key);
                  }}
                >
                  <span className="food-image">
                    <ArtworkImage item={item} />
                  </span>
                  <span className="food-caption">
                    <span className="food-name">{item.name}</span>
                    <Badge variant="secondary">
                      {categories[item.category] ?? item.category}
                    </Badge>
                    {portion?.energy_kcal != null &&
                      portion.protein_g != null && (
                        <span className="basis-full text-xs text-muted-foreground">
                          {servingCaption(item.nutrition.profile_id)}{" "}
                          {item.category === "drink" ? "每杯约" : "每份约"}{" "}
                          {Math.round(portion.energy_kcal)} kcal · 蛋白质{" "}
                          {portion.protein_g.toFixed(1)}g
                        </span>
                      )}
                  </span>
                </MotionButton>
              );
            })}
          </div>
        )}
        {selectedArtwork && (
          <ArtworkDetail
            key={selectedKey}
            item={selectedArtwork}
            product={selected?.product?.card}
            restoreFocus={() =>
              (trigger.current?.isConnected
                ? trigger.current
                : search.current
              )?.focus({ preventScroll: true })
            }
          />
        )}
      </Dialog>
      {status === "ready" && matches.length > shown && (
        <div className="load-more">
          <Button variant="outline" onClick={showMore}>
            再看看更多菜品
            <ArrowDown aria-hidden="true" />
          </Button>
        </div>
      )}
    </section>
  );
}
