import { test, expect } from "@playwright/test";

test("中式和西式早餐分别显示整餐插画", async ({ page }) => {
  await page.goto("./#meals");
  const section = page.getByRole("region", { name: "日常餐食搭配" });
  await section.getByLabel("用餐场景").selectOption("weekday-breakfast");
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

test("餐食可按场景选择，换主食、调份量及去酱后重新计算", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./#meals");
  const section = page.getByRole("region", { name: "日常餐食搭配" });
  await section.getByLabel("用餐场景").selectOption("canteen-lunch");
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
  await dialog
    .getByRole("combobox", { name: "主食", exact: true })
    .selectOption("corn");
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
  await section.getByLabel("排除已列配方中的过敏原").selectOption("milk");
  await expect(section.getByText("没有符合当前条件的餐食。")).toBeVisible();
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
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "下载日常餐食搭配" }).click();
  expect((await download).suggestedFilename()).toBe("meal-plans.json");
});
