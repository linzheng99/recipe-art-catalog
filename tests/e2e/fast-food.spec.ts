import { test, expect } from "@playwright/test";

test("康师傅五款桶面独立展示，详情只显示该规格并支持分享", async ({ page }) => {
  await page.goto("./catalog/");
  const search = page.getByRole("searchbox");
  await search.fill("康师傅");
  const products = page.getByRole("button", { name: /^查看康师傅.+插画详情$/ });
  await expect(products).toHaveCount(5);
  await expect(
    page.getByRole("button", { name: "查看桶装泡面插画详情", exact: true }),
  ).toHaveCount(0);

  await search.fill("康师傅 香菇炖鸡");
  await expect(products).toHaveCount(1);
  await products.first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { level: 2 })).toContainText(
    "香菇炖鸡面（桶装 102 克）",
  );
  await expect(page).toHaveURL(
    /dish=food-master-kong-cn-mushroom-chicken-102g/,
  );
  const brands = dialog.getByRole("region", { name: "品牌产品营养" });
  await expect(
    dialog.getByText("100 kcal / 100 g", { exact: true }),
  ).toHaveCount(0);
  await expect(brands.getByRole("combobox")).toHaveCount(0);
  await brands.getByText("需要通用估算时", { exact: true }).click();
  await expect(brands.getByText("447.8 kcal", { exact: true })).toHaveCount(0);
  await brands.getByRole("button", { name: "接受通用粗估" }).click();
  await expect(brands.getByText("447.8 kcal", { exact: true })).toBeVisible();

  await page.reload();
  await expect(dialog.getByRole("heading", { level: 2 })).toContainText(
    "香菇炖鸡面",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await search.fill("康师傅");
  await products.filter({ hasText: "老坛酸菜牛肉面" }).click();
  await expect(dialog.getByRole("heading", { level: 2 })).toContainText(
    "159 克",
  );
  await brands.getByText("需要通用估算时", { exact: true }).click();
  await brands.getByRole("button", { name: "接受通用粗估" }).click();
  await expect(brands.getByText("698.5 kcal", { exact: true })).toBeVisible();
});

test("雪碧搜索命中品牌标签，按毫升计算并区分原味和无糖", async ({ page }) => {
  await page.goto("./catalog/");
  await page.getByRole("searchbox").fill("雪碧");
  await page
    .getByRole("button", { name: "查看柠檬青柠汽水插画详情", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByText("41 kcal / 100 g", { exact: true }),
  ).toBeVisible();
  const brands = dialog.getByRole("region", { name: "品牌产品营养" });
  await expect(brands.getByText("官方每 100 毫升参考")).toBeVisible();
  await expect(brands.getByText("35.0 kcal", { exact: true })).toBeVisible();
  await brands.getByLabel("饮用量（毫升）").fill("330");
  await expect(brands.getByText("115.5 kcal", { exact: true })).toBeVisible();
  await brands.getByRole("combobox", { name: "选择品牌产品" }).click();
  await page
    .getByRole("option", { name: "无糖雪碧（中国香港）", exact: true })
    .click();
  await expect(brands.getByText("0.0 kcal", { exact: true })).toBeVisible();
  await expect(brands.getByLabel("饮用量（毫升）")).toHaveValue("100");
});

test("品牌搜索可定位共用插画，官方每份和通用每100g分别展示", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./catalog/");
  await page.getByRole("searchbox").fill("巨无霸");
  const card = page.getByRole("button", {
    name: "查看牛肉汉堡插画详情",
    exact: true,
  });
  await card.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("img", { name: "牛肉汉堡" })).toHaveJSProperty(
    "naturalWidth",
    512,
  );
  await expect(
    dialog.getByText("263 kcal / 100 g", { exact: true }),
  ).toBeVisible();
  const brands = dialog.getByRole("region", {
    name: "品牌产品营养",
    exact: true,
  });
  await expect(
    brands.getByRole("combobox", { name: "选择品牌产品" }),
  ).toContainText("巨无霸");
  await expect(brands.getByText("513.0 kcal", { exact: true })).toBeVisible();
  await expect(brands.getByText(/克数未核实，每100g暂无数据/)).toBeVisible();
  await brands.getByLabel("食用份数").fill("2");
  await expect(brands.getByText("1026.0 kcal", { exact: true })).toBeVisible();
  await brands.getByLabel("食用份数").fill("0");
  await expect(brands.getByRole("alert")).toContainText("有效份数");
  await brands.getByLabel("食用份数").fill("1");
  await brands.getByRole("link", { name: "官方营养来源" }).focus();
  await expect(
    brands.getByRole("link", { name: "官方营养来源" }),
  ).toBeFocused();
  await brands.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("brand-official.png") });
  const product = brands.getByRole("combobox", { name: "选择品牌产品" });
  await product.click();
  await page
    .getByRole("option", { name: "麦当劳 汉堡包", exact: true })
    .click();
  await expect(product).toHaveText("麦当劳 汉堡包");
  await expect(
    brands.getByRole("heading", { name: "麦当劳 汉堡包", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: /下载 256 px/ }).click();
  expect((await download).suggestedFilename()).toBe("beef-burger.256.webp");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(card).toBeFocused();
});

test("肯德基缺少官方参考时保持未知，粗估必须主动展开接受", async ({
  page,
}, testInfo) => {
  await page.goto("./catalog/");
  await page.getByRole("searchbox").fill("肯德基香辣鸡腿堡");
  await page
    .getByRole("button", { name: "查看酥脆鸡肉汉堡插画详情", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  const brands = dialog.getByRole("region", {
    name: "品牌产品营养",
    exact: true,
  });
  await expect(
    brands.getByRole("combobox", { name: "选择品牌产品" }),
  ).toContainText("香辣鸡腿堡");
  await expect(
    brands.getByText("官方营养待补充", { exact: true }),
  ).toBeVisible();
  await expect(brands.getByText("276.0 kcal", { exact: true })).toHaveCount(0);
  await brands
    .getByRole("button", { name: "需要通用估算时", exact: true })
    .click();
  await brands
    .getByRole("button", { name: "接受通用粗估", exact: true })
    .click();
  await expect(
    brands.getByText("同类食物粗估 · 每100g · 非该品牌官方数据", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(brands.getByText("276.0 kcal", { exact: true })).toBeVisible();
  await brands.scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("brand-proxy.png") });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expect(
    dialog.getByText("项目整理食品参考", { exact: true }),
  ).toHaveCount(1);
  await expect(dialog.getByText("烹饪难度", { exact: true })).toHaveCount(0);
});
