import { Copy, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArtworkDialog, ArtworkDownloads } from "@/components/artwork-dialog";
import { ArtworkImage } from "@/components/artwork-image";
import { DeferredRecipeDetails } from "@/components/deferred-recipe-details";
import { NutritionPanel } from "@/components/nutrition-panel";
import { FoodReferencesPanel } from "@/components/food-references-panel";
import { categories, imageURL } from "@/lib/catalog";
import { copyAddress, copyText } from "@/lib/clipboard";
import { getDishURL } from "@/lib/dish-link";
import type { Artwork } from "@/lib/catalog";
import { useCatalogStore } from "@/stores/catalog-store";
import { recipeDetailsCacheKey } from "@/lib/recipe-details";

export function ArtworkDetail({
  item,
  restoreFocus,
}: {
  item: Artwork;
  restoreFocus: () => void;
}) {
  const details = useCatalogStore(
    (state) => state.recipeDetails[recipeDetailsCacheKey(item)],
  );
  const query = useCatalogStore((state) => state.query);
  const nutritionItem =
    details?.status === "ready"
      ? {
          ...item,
          nutrition: details.nutrition ?? item.nutrition,
          nutrition_profiles:
            details.nutrition_profiles ?? item.nutrition_profiles,
        }
      : item;
  return (
    <ArtworkDialog
      title={item.name}
      description="独立生成的菜品示意插画，提供透明 WebP 下载与逐篇来源。"
      preview={<ArtworkImage key={item.key} item={item} size="512" eager />}
      restoreFocus={restoreFocus}
      summary={
        <>
          <Badge variant="secondary">
            {categories[item.category] ?? item.category}
          </Badge>
          {item.aliases.length > 0 && (
            <p className="detail-aliases">也叫：{item.aliases.join("、")}</p>
          )}
          <dl className="detail-specs">
            <div>
              <dt>图片规格</dt>
              <dd>256 / 512 px · 透明 WebP</dd>
            </div>
          </dl>
          <NutritionPanel key={item.key} item={nutritionItem} />
          <ArtworkDownloads
            name={item.key}
            variants={item.variants}
            url={(size) => imageURL(item, size)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() =>
                void copyText(
                  getDishURL(item.key),
                  "菜品链接已复制",
                  "请复制这个菜品链接",
                )
              }
            >
              <Link2 aria-hidden="true" />
              复制菜品链接
            </Button>
            <Button
              variant="ghost"
              onClick={() => void copyAddress(imageURL(item, "256"))}
            >
              <Copy aria-hidden="true" />
              复制图片地址
            </Button>
          </div>
        </>
      }
    >
      <FoodReferencesPanel
        key={`${item.key}:${details?.status}`}
        foods={
          details?.status === "ready"
            ? details.food_references
            : item.food_references
        }
        query={query}
      />
      <DeferredRecipeDetails item={item} />
    </ArtworkDialog>
  );
}
