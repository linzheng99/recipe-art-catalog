import { test, expect } from "@playwright/test";

test("按食品类型区分酸奶营养，干噎酸奶须主动接受粗估", async ({ page }) => {
  await page.goto("./catalog/");
  await page.getByRole("searchbox").fill("干噎酸奶");
  await page
    .getByRole("button", { name: "查看原味无糖希腊酸奶插画详情" })
    .click();
  const group = page.getByRole("region", { name: "同类食品营养参考" });
  const selection = group.getByRole("combobox", { name: "选择食品类型" });
  await expect(selection).toHaveText("干噎酸奶（原味）");
  await expect(group.getByText("直接营养参考待补充")).toBeVisible();
  await group.getByText("需要通用估算时").click();
  await expect(group.getByText("97.0 kcal", { exact: true })).toHaveCount(0);
  await group.getByRole("button", { name: "接受通用粗估" }).click();
  await expect(group.getByText("97.0 kcal", { exact: true })).toBeVisible();

  await selection.click();
  await page.getByRole("option", { name: "脱脂原味酸奶", exact: true }).click();
  await expect(group.getByText("56.0 kcal", { exact: true })).toBeVisible();
  await expect(group.getByText("97.0 kcal", { exact: true })).toHaveCount(0);
});
