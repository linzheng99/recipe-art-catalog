import { expect, test } from "@playwright/test";
import { openCategoryFilters } from "./category-filters";

test("首页和分类总览可直达列表，返回和前进恢复分类，关闭详情后保留卡片焦点", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: "light" });
  const documents: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "document") documents.push(request.url());
  });
  await page.goto("./");
  const browse = page.getByRole("link", { name: "按分类浏览" });
  await browse.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/recipe-art-catalog\/categories\/$/);
  await expect(page.getByRole("main")).toBeFocused();
  const seafood = page.getByRole("link", { name: /^水产海鲜/ });
  await expect(seafood).toHaveText(/水产海鲜\s*32 项/);
  await expect(seafood.locator("img")).toHaveJSProperty("naturalWidth", 256);
  const covers = await page
    .locator(".category-cover img")
    .evaluateAll((images) => images.map((image) => image.getAttribute("src")));
  expect(covers).toHaveLength(14);
  expect(new Set(covers).size).toBe(14);
  for (const cover of covers)
    expect(cover).toMatch(
      /\/assets\/category-covers\/[\w-]+\.[a-f0-9]{16}\.256\.webp$/,
    );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
  await page.screenshot({
    path: testInfo.outputPath("categories-light.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "深色外观" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.screenshot({
    path: testInfo.outputPath("categories-dark.png"),
    fullPage: true,
  });
  await seafood.click();
  await expect(page).toHaveURL(/\/catalog\/\?category=aquatic$/);
  await expect(page.getByText("32 道菜品")).toBeVisible();
  expect(documents).toHaveLength(1);

  await (
    await openCategoryFilters(page)
  )
    .getByRole("button", { name: "清爽素菜" })
    .click();
  await expect(page).toHaveURL(/\?category=vegetable_dish$/);
  if (testInfo.project.name === "mobile") {
    const toggle = page.getByRole("button", { name: "切换分类" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeFocused();
  }
  await page.goBack();
  await expect(page.getByText("32 道菜品")).toBeVisible();
  await page.goForward();
  await expect(page.getByText("130 道菜品")).toBeVisible();

  const card = page.getByRole("button", { name: "查看西红柿炒鸡蛋插画详情" });
  await card.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\?category=vegetable_dish$/);
  await expect(card).toBeFocused();

  await page.getByRole("searchbox").fill("番茄");
  await page.getByRole("link", { name: "返回分类" }).click();
  await expect(page.getByRole("heading", { name: "菜谱分类" })).toBeVisible();
  await page.getByRole("link", { name: /^半成品/ }).click();
  await expect(page).toHaveURL(/\?category=semi-finished$/);
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await expect(page.getByText("10 道菜品")).toBeVisible();
});

test("分类总览在仓库子路径上可直接打开，目录失败后可重试，再跳转到一人餐", async ({
  page,
}) => {
  const viewport = page.viewportSize();
  if (viewport && viewport.width < 500)
    await page.setViewportSize({ width: 320, height: viewport.height });
  await page.route(
    "**/manifest-lite.json",
    (route) => route.fulfill({ status: 503, body: "unavailable" }),
    { times: 1 },
  );
  await page.goto("./categories/");
  await expect(page.getByRole("heading", { name: "菜谱分类" })).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("暂时无法载入");
  await expect(
    page.getByRole("link", { name: "家常荤菜" }).locator("img"),
  ).toHaveJSProperty("naturalWidth", 256);
  await expect(page.getByRole("link", { name: "全部菜品" })).toBeVisible();
  await page.getByRole("button", { name: "重新加载" }).click();
  const singleMeal = page.getByRole("link", { name: /^一人餐/ });
  await expect(singleMeal).toHaveText(/一人餐\s*7 项/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await singleMeal.click();
  await expect(page).toHaveURL(/\/catalog\/\?serving=catalog$/);
  await expect(page.getByText("7 道菜品")).toBeVisible();
  await page.reload();
  await expect(page.getByText("7 道菜品")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "一人餐", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
