import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFoodReferences } from "../../src/lib/food-reference";
import { parseRecipeData } from "../../src/lib/recipe-details";
import { parseCatalog } from "../../src/lib/catalog";

const catalog = parseCatalog(
  JSON.parse(
    readFileSync(
      new URL("../../public/manifest-lite.json", import.meta.url),
      "utf8",
    ),
  ),
);
const item = catalog.artworks.find((a) => a.key === "crispy-chicken-burger")!;
const data = JSON.parse(
  readFileSync(
    new URL(`../../public/${item.recipe_details!.path}`, import.meta.url),
    "utf8",
  ),
);

describe("食品详情解析", () => {
  it("校验图片归属、完整食品数量与未知状态，保留官方单份数值", () => {
    const detail = parseRecipeData(data, item);
    expect(detail.food_references).toHaveLength(item.food_count!);
    expect(
      detail.food_references!.find((f) => f.id === "food-mcd-cn-47-26")!
        .nutrition.per_serving!.nutrients.energy_kcal,
    ).toBe(485);
    const missing = structuredClone(data);
    delete missing.food_references;
    expect(() => parseRecipeData(missing, item)).toThrow(/Missing food/);
    const short = structuredClone(data);
    short.food_references.pop();
    expect(() => parseRecipeData(short, item)).toThrow(/count mismatch/);
  });
  it("拒绝跨图片食品、虚构每100g及未经明确接受的代理字段", () => {
    const foods = data.food_references;
    expect(() => parseFoodReferences(foods, "beef-burger")).toThrow();
    const bad = structuredClone(foods);
    bad.find(
      (f: { id: string }) => f.id === "food-kfc-cn-spicy-chicken-burger",
    ).nutrition.per_100g.energy_kcal = 276;
    expect(() => parseFoodReferences(bad, item.key)).toThrow(/unknown/);
    const unit = structuredClone(foods);
    unit.find(
      (f: { id: string }) => f.id === "food-mcd-cn-47-26",
    ).nutrition.per_100g.energy_kcal = 485;
    expect(() => parseFoodReferences(unit, item.key)).toThrow(
      /official serving/,
    );
    const proxy = structuredClone(foods);
    proxy.find(
      (f: { id: string }) => f.id === "food-kfc-cn-spicy-chicken-burger",
    ).fallback.requires_explicit_acceptance = false;
    expect(() => parseFoodReferences(proxy, item.key)).toThrow(/fallback/);
  });
});
