import { test, expect } from "@playwright/test";

test("酸奶显示来源总糖，添加糖缺失独立展示", async ({ page }) => {
  await page.goto("./catalog/");
  await page.getByRole("searchbox").fill("脱脂原味酸奶");
  await page
    .getByRole("button", { name: "查看原味无糖希腊酸奶插画详情" })
    .click();
  const group = page.getByRole("region", { name: "同类食品营养参考" });
  const additional = group.getByLabel("其他营养素");
  await expect(
    additional
      .locator("div")
      .filter({ has: page.locator("dt", { hasText: /^总糖$/ }) })
      .getByText("7.68 g", { exact: true }),
  ).toBeVisible();
  await expect(
    additional
      .locator("div")
      .filter({ has: page.locator("dt", { hasText: /^添加糖$/ }) })
      .getByText("暂无数据", { exact: true }),
  ).toBeVisible();
});

test("新早餐搭配切换酸奶与水果并同步重算，半份继续生效", async ({
  page,
}, testInfo) => {
  await page.goto("./meals/");
  const card = page.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "燕麦酸奶草莓", exact: true }),
  });
  await card.getByRole("button", { name: "查看餐食详情" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("button", { name: "燕麦低脂希腊酸奶草莓", exact: true })
    .click();
  await expect(dialog.getByRole("combobox", { name: "蛋白质食物" })).toHaveText(
    "低脂原味希腊酸奶",
  );
  await expect(dialog.getByText("269.3 kcal", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "半份", exact: true }).click();
  await expect(dialog.getByText("134.7 kcal", { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("meal-variation.png") });
  await dialog.getByText("搭配与标签参考", { exact: true }).click();
  await expect(
    dialog.getByRole("link", { name: "FDA 营养成分标签说明" }),
  ).toBeVisible();
});
