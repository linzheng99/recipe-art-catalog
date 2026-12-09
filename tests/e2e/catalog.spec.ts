import { test, expect } from "@playwright/test";
import { COMMON_PROMPT } from "../../src/lib/prompt-template";
import type { Artwork } from "../../src/lib/catalog";
import { readFileSync } from "node:fs";
import { openCategoryFilters } from "./category-filters";

const fixture = JSON.parse(
  readFileSync(new URL("../../public/manifest.json", import.meta.url), "utf8"),
);
const liteFixture = JSON.parse(
  readFileSync(
    new URL("../../public/manifest-lite.json", import.meta.url),
    "utf8",
  ),
);

test("首屏只读取轻量目录，打开详情才并行加载正文和渲染代码，再次打开复用正文", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) =>
    requests.push(new URL(request.url()).pathname),
  );
  const tomato = liteFixture.artworks.find(
    (item: { key: string }) => item.key === "tomato-egg",
  );
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/${tomato.recipe_details.path}`, async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("./catalog/");
    await expect(page.getByRole("searchbox")).toBeEnabled();
    expect(requests.some((path) => path.endsWith("/manifest-lite.json"))).toBe(
      true,
    );
    expect(requests.some((path) => path.endsWith("/manifest.json"))).toBe(
      false,
    );
    expect(
      requests.filter((path) => path.includes("/recipe-details/")),
    ).toEqual([]);
    expect(
      requests.filter((path) =>
        /\/assets\/recipe-details-[^/]+\.js$/.test(path),
      ),
    ).toEqual([]);
    await page.getByRole("searchbox").fill("番茄炒蛋");
    const card = page.getByRole("button", { name: "查看西红柿炒鸡蛋插画详情" });
    await card.click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("link", { name: /下载 256 px/ }),
    ).toBeVisible();
    await expect(dialog.getByRole("status")).toContainText("正在加载菜谱");
    await expect
      .poll(
        () =>
          requests.filter((path) =>
            /\/assets\/recipe-details-[^/]+\.js$/.test(path),
          ).length,
      )
      .toBeGreaterThan(0);
    await expect
      .poll(
        () =>
          requests.filter((path) => path.includes("/recipe-details/")).length,
      )
      .toBe(1);
    release();
    await expect(
      dialog.getByRole("heading", { name: "制作步骤" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await card.click();
    await expect(
      dialog.getByRole("heading", { name: "制作步骤" }),
    ).toBeVisible();
    expect(
      requests.filter((path) => path.includes("/recipe-details/")),
    ).toEqual([`/recipe-art-catalog/${tomato.recipe_details.path}`]);
  } finally {
    release();
  }
});

test("正文请求失败不影响图片下载与来源，重试后恢复正文", async ({ page }) => {
  let attempts = 0;
  await page.route(
    "**/assets/recipe-details/tomato-egg.*.json",
    async (route) => {
      attempts += 1;
      if (attempts === 1)
        await route.fulfill({ status: 503, body: "unavailable" });
      else await route.continue();
    },
  );
  await page.goto("./catalog/");
  const search = page.getByRole("searchbox");
  await expect(search).toBeEnabled();
  await search.fill("番茄炒蛋");
  await page.getByRole("button", { name: "查看西红柿炒鸡蛋插画详情" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toContainText("菜谱暂时没有加载成功");
  await expect(dialog.getByRole("link", { name: /下载 256 px/ })).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "查看原菜谱", exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "重新加载菜谱" }).click();
  await expect(dialog.getByRole("heading", { name: "制作步骤" })).toBeVisible();
  expect(attempts).toBe(2);
});

test("详情代码加载失败仍保留图片、下载和原菜谱入口", async ({ page }) => {
  await page.route("**/assets/recipe-details-*.js", (route) => route.abort());
  await page.goto("./catalog/");
  const search = page.getByRole("searchbox");
  await expect(search).toBeEnabled();
  await search.fill("番茄炒蛋");
  await page.getByRole("button", { name: "查看西红柿炒鸡蛋插画详情" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toContainText("菜谱内容暂时无法显示");
  await expect(
    dialog.getByRole("img", { name: "西红柿炒鸡蛋" }),
  ).toHaveJSProperty("naturalWidth", 512);
  await expect(dialog.getByRole("link", { name: /下载 256 px/ })).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: /查看原菜谱：/ }),
  ).toBeVisible();
});

test("搜索、分类、键盘详情、下载和主题在仓库子路径可用", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("./catalog/");
  const gallerySize = (fixture.artworks as Artwork[]).reduce(
    (count, item) => count + (item.product_cards?.length ?? 1),
    0,
  );
  await expect(
    page.getByRole("status").filter({
      hasText: `${gallerySize} 道菜品`,
    }),
  ).toBeVisible();
  const cards = page.getByRole("button", { name: /^查看.+插画详情$/ });
  await expect(cards).toHaveCount(24);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("home.png") });
  await page.getByRole("button", { name: "再看看更多菜品" }).click();
  await expect(cards).toHaveCount(48);
  await (
    await openCategoryFilters(page)
  )
    .getByRole("button", { name: "清爽素菜", exact: true })
    .click();
  expect(await cards.count()).toBeGreaterThan(0);
  expect(await cards.count()).toBeLessThanOrEqual(24);
  await (
    await openCategoryFilters(page)
  )
    .getByRole("button", { name: "全部菜品", exact: true })
    .click();
  const search = page.getByRole("searchbox");
  await search.fill("番茄炒蛋");
  const card = page.getByRole("button", { name: "查看西红柿炒鸡蛋插画详情" });
  await card.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "西红柿炒鸡蛋", level: 2 }),
  ).toBeVisible();
  const image = dialog.getByRole("img", { name: "西红柿炒鸡蛋" });
  await expect(image).toHaveJSProperty("naturalWidth", 512);
  const recipe = dialog.getByRole("region", {
    name: "西红柿炒鸡蛋",
    exact: true,
  });
  await expect(recipe).toContainText("一道酸甜开胃的家常菜肴");
  await expect(recipe.getByLabel("HowToCook 预估难度：2 星")).toBeVisible();
  await expect(
    recipe.getByRole("heading", { name: "食材与工具" }),
  ).toBeVisible();
  await expect(recipe.getByRole("heading", { name: "用量参考" })).toBeVisible();
  await expect(recipe.getByRole("heading", { name: "制作步骤" })).toBeVisible();
  await expect(recipe.getByText("西红柿洗净", { exact: true })).toBeVisible();
  await expect(dialog.locator("img")).toHaveCount(1);
  await recipe
    .getByRole("heading", { name: "西红柿炒鸡蛋", exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("recipe-light.png") });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.screenshot({ path: testInfo.outputPath("recipe-dark.png") });
  await expect(
    dialog.getByRole("button", { name: "关闭详情" }),
  ).toBeInViewport();
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.screenshot({ path: testInfo.outputPath("detail.png") });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("link", { name: /下载 256 px/ }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("tomato-egg.256.webp");
  expect(await download.failure()).toBeNull();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(card).toBeFocused();
  await search.fill("不存在的菜品xyz");
  await expect(
    page.getByText("暂时没有找到这道菜，试试别称或其他分类吧。"),
  ).toBeVisible();
  await page.getByRole("button", { name: "清除筛选" }).click();
  await expect(cards).toHaveCount(24);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.screenshot({ path: testInfo.outputPath("dark.png") });
  await page.getByRole("button", { name: "浅色外观" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("蒸蛋的两篇原菜谱分别展示，旧目录缺少正文时仍可打开来源", async ({
  page,
}) => {
  await page.goto("./catalog/");
  const search = page.getByRole("searchbox");
  await expect(search).toBeEnabled();
  await search.fill("蒸水蛋");
  await page.getByRole("button", { name: "查看蒸水蛋插画详情" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("region", { name: "蒸水蛋", exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("region", { name: "鸡蛋羹", exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "查看原菜谱", exact: true }),
  ).toHaveCount(2);
  await page.keyboard.press("Escape");
  const legacy = structuredClone(fixture);
  legacy.artworks.forEach(
    (item: { reference_recipes: Record<string, unknown>[] }) =>
      item.reference_recipes.forEach((recipe) => delete recipe.details),
  );
  await page.route("**/manifest-lite.json", (route) =>
    route.fulfill({ status: 404 }),
  );
  await page.route("**/manifest.json", (route) =>
    route.fulfill({ json: legacy }),
  );
  await page.reload();
  await expect(search).toBeEnabled();
  await search.fill("番茄炒蛋");
  await page.getByRole("button", { name: "查看西红柿炒鸡蛋插画详情" }).click();
  await expect(
    dialog.getByText("本站暂未收录这篇菜谱正文，可通过原菜谱链接查看。"),
  ).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "查看原菜谱", exact: true }),
  ).toHaveAttribute("href", /github.com\/Anduin2017\/HowToCook\/blob\//);
});

test("目录失败可重试，图片失败有可读回退", async ({ page }) => {
  let attempts = 0;
  await page.route("**/manifest-lite.json", async (route) => {
    attempts += 1;
    if (attempts === 1)
      await route.fulfill({ status: 503, body: "unavailable" });
    else await route.continue();
  });
  await page.route("**/tomato-egg.*.webp", (route) => route.abort());
  await page.goto("./catalog/");
  await expect(page.getByRole("alert")).toContainText("图鉴暂时没有打开");
  await page.getByRole("button", { name: "重新加载" }).click();
  await expect(page.getByRole("searchbox")).toBeEnabled();
  await page.getByRole("searchbox").fill("番茄炒蛋");
  await expect(
    page
      .getByRole("button", { name: "查看西红柿炒鸡蛋插画详情" })
      .getByRole("img", { name: "西红柿炒鸡蛋（图片暂未加载）" }),
  ).toBeVisible();
});

test("页眉弹窗可复制公共 Prompt，详情中不再重复", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          (window as Window & { copiedPrompt?: string }).copiedPrompt = text;
        },
      },
    });
  });
  await page.goto("./");
  const promptButton = page.getByRole("button", {
    name: "Prompt",
    exact: true,
  });
  const section = page.getByRole("dialog", { name: "公共生成 Prompt" });
  const prompt = section.getByLabel("公共生成 Prompt 模板", { exact: true });
  await expect(section).toHaveCount(0);
  await promptButton.click();
  await expect(prompt).toHaveText(COMMON_PROMPT);
  await section.getByRole("button", { name: "复制公共 Prompt" }).click();
  expect(
    await page.evaluate(
      () => (window as Window & { copiedPrompt?: string }).copiedPrompt,
    ),
  ).toBe(COMMON_PROMPT);
  await expect(
    section.getByRole("status").filter({ hasText: "Prompt 已复制" }),
  ).toBeVisible();
  expect(
    await section.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  await section.screenshot({
    path: testInfo.outputPath("common-prompt-light.png"),
  });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  await section.scrollIntoViewIfNeeded();
  await section.screenshot({
    path: testInfo.outputPath("common-prompt-dark.png"),
  });
  await page.keyboard.press("Escape");
  await expect(promptButton).toBeFocused();
  const nav = page.getByRole("navigation", { name: "主导航" });
  await nav.getByRole("link", { name: "插画图鉴" }).click();
  await page.getByRole("searchbox").fill("糖醋里脊");
  await page.getByRole("button", { name: "查看糖醋里脊插画详情" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: /Prompt/ })).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: /Prompt/ })).toHaveCount(0);
  await expect(dialog.getByRole("link", { name: /下载 256 px/ })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.route("**/manifest-lite.json", (route) =>
    route.fulfill({ status: 503, body: "unavailable" }),
  );
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("图鉴暂时没有打开");
  await promptButton.click();
  await expect(prompt).toHaveText(COMMON_PROMPT);
  await expect(
    section.getByRole("button", { name: "复制公共 Prompt" }),
  ).toBeEnabled();
});

test("页眉在数据接入旁展示热量公式，并可用键盘关闭", async ({ page }) => {
  const viewport = page.viewportSize();
  if (viewport && viewport.width < 500)
    await page.setViewportSize({ width: 320, height: viewport.height });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("./");
  const header = page.getByRole("banner");
  const data = header.getByRole("button", { name: "数据接入" });
  const trigger = header.getByRole("button", { name: "热量公式" });
  await data.focus();
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  expect(
    await header.evaluate((element) => element.scrollWidth <= innerWidth),
  ).toBe(true);
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "热量公式" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("成品每 100 g", { exact: true })).toBeVisible();
  await expect(dialog.getByText(/358\.37 kcal/)).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "4/4/9 热量校验" }),
  ).toBeVisible();
  expect(
    await dialog.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("首页入口打开独立页面，分类和主题在刷新及跨页面时保持", async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: "light" });
  const requests: string[] = [];
  const documentRequests: string[] = [];
  page.on("request", (request) =>
    requests.push(new URL(request.url()).pathname),
  );
  page.on("request", (request) => {
    if (request.resourceType() === "document")
      documentRequests.push(new URL(request.url()).pathname);
  });
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: /好好吃饭.*尽兴生活/, level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /Q 版拼盘/ }),
  ).not.toHaveJSProperty("naturalWidth", 0);
  const hero = page.getByRole("region", { name: /好好吃饭.*尽兴生活/ });
  const browse = hero.getByRole("link", { name: "按分类浏览", exact: true });
  await expect(hero.getByRole("link")).toHaveCount(1);
  await expect(browse).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath("landing.png") });
  const promptTop = await page
    .locator("#source")
    .evaluate(
      (section) => section.getBoundingClientRect().top - window.innerHeight,
    );
  expect(promptTop).toBeGreaterThanOrEqual(-1);
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  expect(
    requests.some((path) => /\/(manifest-lite|meals\/index)\.json$/.test(path)),
  ).toBe(false);

  await page.getByRole("button", { name: "深色外观" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await page.screenshot({ path: testInfo.outputPath("landing-dark.png") });
  await browse.click();
  await expect(page).toHaveURL(/\/categories\/$/);
  await page.getByRole("link", { name: "全部菜品", exact: true }).click();
  await expect(page).toHaveURL(/\/catalog\/$/);
  expect(documentRequests).toHaveLength(1);
  await expect(
    page.getByRole("heading", { name: "菜谱图鉴", level: 1 }),
  ).toBeVisible();
  const filters = await openCategoryFilters(page);
  await filters.getByRole("button", { name: "早餐", exact: true }).click();
  await expect(page).toHaveURL(/\/catalog\/\?category=breakfast$/);
  await page.reload();
  await openCategoryFilters(page);
  await expect(
    filters.getByRole("button", { name: "早餐", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(page.getByRole("heading", { name: "日常餐食搭配" })).toHaveCount(
    0,
  );

  const nav = page.getByRole("navigation", { name: "主导航" });
  await nav.getByRole("link", { name: "餐食搭配" }).click();
  await expect(page).toHaveURL(/\/meals\/$/);
  await expect(nav.getByRole("link", { name: "餐食搭配" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.goBack();
  await expect(page).toHaveURL(/\/catalog\/\?category=breakfast$/);
  await openCategoryFilters(page);
  await expect(
    filters.getByRole("button", { name: "早餐", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goForward();
  await expect(page).toHaveURL(/\/meals\/$/);
  expect(documentRequests).toHaveLength(2);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "日常餐食搭配", level: 1 }),
  ).toBeVisible();
  await expect(page.getByLabel("用餐场景")).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveCount(0);
});
