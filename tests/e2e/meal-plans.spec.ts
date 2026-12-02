import { test, expect } from "@playwright/test";

test("餐食卡片按窗口宽度切换两列、三列和四列", async ({ page }, testInfo) => {
  await page.goto("./meals/");
  const grid = page.getByRole("list", { name: "餐食搭配" });
  const cards = grid.getByRole("listitem");
  const filters = page.getByRole("group", { name: "餐食筛选" });
  await expect(cards.nth(4)).toBeVisible();

  for (const [width, columns] of [
    [320, 2],
    [390, 2],
    [820, 3],
    [1280, 4],
  ]) {
    await page.setViewportSize({ width, height: 850 });
    const layout = await cards.evaluateAll((items) => {
      const top = items[0].getBoundingClientRect().top;
      return {
        columns: items.filter(
          (item) => item.getBoundingClientRect().top === top,
        ).length,
        fits: document.documentElement.scrollWidth <= window.innerWidth,
      };
    });
    expect(layout).toEqual({ columns, fits: true });
    expect(
      await filters.locator("label").evaluateAll((labels) =>
        labels.every((label) => {
          const field = (label as HTMLLabelElement).control;
          return (
            field !== null &&
            label.getBoundingClientRect().right <
              field.getBoundingClientRect().left
          );
        }),
      ),
    ).toBe(true);
    expect(
      await cards.locator(".meal-card-footer").evaluateAll((footers) =>
        footers.every((footer) => {
          const [method, action] = Array.from(footer.children, (child) =>
            child.getBoundingClientRect(),
          );
          return (
            method.right < action.left &&
            Math.abs(
              method.top + method.height / 2 - action.top - action.height / 2,
            ) < 1
          );
        }),
      ),
    ).toBe(true);
    if (width === 390 || width === 1280) {
      await expect(grid.getByRole("img").first()).not.toHaveJSProperty(
        "naturalWidth",
        0,
      );
      await page.screenshot({
        path: testInfo.outputPath(`meals-${width}.png`),
      });
    }
  }
});

test("滚动餐食搭配时查询栏吸顶，仍可切换用餐场景", async ({ page }) => {
  await page.goto("./meals/");
  const scene = page.getByLabel("用餐场景");
  await expect(scene).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
  await expect(page.getByRole("banner")).not.toBeInViewport();
  const queryBar = page.locator(".query-bar");
  const count = queryBar.getByRole("status");
  await expect(count).toHaveText("23 套餐食");
  await expect
    .poll(() => queryBar.evaluate((bar) => bar.getBoundingClientRect().top))
    .toBeCloseTo(0);
  await expect(scene).toBeInViewport();
  await scene.press("ArrowDown");
  await page
    .getByRole("option", { name: "工作日早餐", exact: true })
    .press("Enter");
  await expect(scene).toHaveText("工作日早餐");
  await expect(count).toHaveText("6 套餐食");
  await expect(
    page.getByRole("heading", { name: "燕麦酸奶草莓" }),
  ).toBeVisible();
});

test("中式和西式早餐分别显示整餐插画", async ({ page }) => {
  await page.goto("./meals/");
  const section = page.getByRole("region", { name: "日常餐食搭配" });
  await section.getByRole("combobox", { name: "用餐场景" }).click();
  await page.getByRole("option", { name: "工作日早餐", exact: true }).click();
  const images = [
    section.getByRole("img", { name: "馒头水煮蛋无糖豆浆整餐插画" }),
    section.getByRole("img", { name: "燕麦酸奶草莓整餐插画" }),
  ];
  for (const artwork of images) {
    await artwork.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        artwork.evaluate(
          (element) => (element as HTMLImageElement).naturalWidth,
        ),
      )
      .toBeGreaterThan(0);
  }
  expect(await images[0].getAttribute("src")).not.toBe(
    await images[1].getAttribute("src"),
  );
});

test("小米早餐显示树坚果，去掉核桃后重新计算整份", async ({ page }) => {
  await page.goto("./meals/");
  const meal = page.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "小米核桃酸奶碗" }),
  });
  await meal.getByRole("button", { name: "查看餐食详情" }).click();
  const dialog = page.getByRole("dialog", { name: "小米核桃酸奶碗" });
  await expect(dialog.getByText("整份估算 · 360 g")).toBeVisible();
  await expect(dialog.getByText(/配方已识别的过敏原.*树坚果/)).toBeVisible();
  await dialog.getByRole("button", { name: "去掉配菜" }).click();
  await expect(dialog.getByText("整份估算 · 350 g")).toBeVisible();
  await expect(dialog.getByText(/配方已识别的过敏原.*树坚果/)).toHaveCount(0);
  await expect(dialog.getByText(/交叉接触未知/)).toBeVisible();
});

test("餐食可按场景选择，换主食、调份量及去酱后重新计算", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./meals/");
  const section = page.getByRole("region", { name: "日常餐食搭配" });
  await section.getByRole("combobox", { name: "用餐场景" }).click();
  await page.getByRole("option", { name: "食堂午餐", exact: true }).click();
  const meal = section.getByRole("listitem").filter({
    has: page.getByRole("heading", {
      name: "食堂鸡胸西兰花饭",
      exact: true,
    }),
  });
  const trigger = meal.getByRole("button", { name: "查看餐食详情" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "食堂鸡胸西兰花饭" });
  await expect(
    dialog.getByRole("img", { name: "食堂鸡胸西兰花饭整餐插画" }),
  ).toHaveJSProperty("naturalWidth", 512);
  await expect(
    dialog.getByRole("heading", { name: "食材用量与来源" }),
  ).toBeVisible();
  await expect(dialog.getByText("整份估算 · 416 g")).toBeVisible();
  await dialog.getByRole("combobox", { name: "主食", exact: true }).click();
  await page.getByRole("option", { name: "水煮玉米", exact: true }).click();
  await dialog
    .getByRole("spinbutton", { name: "蛋白质食物克数", exact: true })
    .fill("150");
  await dialog.getByRole("button", { name: "去掉另配酱汁" }).click();
  await expect(dialog.getByText("整份估算 · 420 g")).toBeVisible();
  await dialog.getByRole("button", { name: "半份", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog.getByText("半份估算 · 210 g")).toBeVisible();
  await expect(dialog.getByText(/实际配料待核对/)).toBeVisible();
  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: /下载 512 px/ }).click();
  expect((await download).suggestedFilename()).toBe(
    "meal-canteen-chicken-rice.512.webp",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  const allergens = section.getByRole("combobox", {
    name: "排除已列配方中的过敏原",
  });
  await allergens.click();
  await page.getByRole("option", { name: "乳", exact: true }).click();
  await expect(section.getByText("没有符合当前条件的餐食。")).toBeVisible();
  await allergens.click();
  await page.getByRole("option", { name: "不限", exact: true }).click();
  await expect(trigger).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("餐食目录加载失败可重试，并从仓库子路径下载 JSON", async ({ page }) => {
  await page.route(
    "**/meals/index.json",
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await page.goto("./#meals");
  const section = page.getByRole("region", { name: "日常餐食搭配" });
  await section.getByRole("button", { name: "重试餐食目录" }).click();
  await expect(section.getByLabel("用餐场景")).toBeVisible();
  await page.getByRole("button", { name: "数据接入" }).click();
  const data = page.getByRole("dialog", { name: "数据接入" });
  await expect(data.getByLabel("数据读取示例")).toContainText(
    "nutrition_catalog",
  );
  const download = page.waitForEvent("download");
  await data.getByRole("link", { name: "下载日常餐食搭配" }).click();
  expect((await download).suggestedFilename()).toBe("meal-plans.json");
});
