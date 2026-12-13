import type { Artwork, GalleryCard } from "./catalog-types";
export const categories: Record<string, string> = {
  meat_dish: "家常荤菜",
  vegetable_dish: "清爽素菜",
  aquatic: "水产海鲜",
  fruit: "水果",
  simple_vegetables: "简做蔬菜",
  breakfast: "早餐",
  staple: "主食",
  nuts: "坚果",
  dessert: "甜点",
  drink: "饮品",
  condiment: "调味",
  soup: "汤羹",
  "semi-finished": "半成品",
};

export function galleryCards(artworks: Artwork[]): GalleryCard[] {
  return artworks.flatMap<GalleryCard>((artwork) =>
    artwork.product_cards?.length
      ? artwork.product_cards.map((card) => ({
          ...artwork,
          key: card.id,
          name: card.name,
          aliases: artwork.aliases,
          search_terms: card.search_terms,
          difficulty: [],
          product: { artwork, card },
        }))
      : [artwork],
  );
}

export const normalize = (text: string) =>
  text.normalize("NFKC").replace(/\s+/g, "").toLowerCase();

export function matchesCategory(item: Artwork, category: string) {
  if (category !== "simple_vegetables")
    return category === "all" || item.category === category;
  return (
    item.category === "vegetable_dish" &&
    (item.preparation !== undefined || /^(清水煮|白灼|清蒸)/.test(item.name))
  );
}

export function hasServingMeal(item: Artwork) {
  return item.category !== "drink" && item.nutrition.per_serving != null;
}

export function filterArtworks<T extends Artwork>(
  artworks: T[],
  query: string,
  category: string,
  difficulty = "all",
) {
  const term = normalize(query);
  const tokens = query.normalize("NFKC").trim().split(/\s+/).map(normalize);
  return artworks
    .filter((item) => {
      const names = [
        item.name,
        ...item.aliases,
        ...(item.search_terms ?? []),
      ].map(normalize);
      const levels =
        item.difficulty ??
        item.reference_recipes.flatMap((recipe) => {
          const stars = recipe.details?.difficulty;
          return stars && /^★{1,5}$/.test(stars) ? [stars.length] : [];
        });
      return (
        matchesCategory(item, category) &&
        (difficulty === "all" || levels.includes(Number(difficulty))) &&
        (names.some((name) => name.includes(term)) ||
          tokens.every((token) => names.some((name) => name.includes(token))))
      );
    })
    .sort((a, b) => {
      // 完整菜名或别称优先，其余结果保留原目录顺序。
      const exact = (item: Artwork) =>
        [item.name, ...item.aliases].some((name) => normalize(name) === term);
      return Number(exact(b)) - Number(exact(a));
    });
}
