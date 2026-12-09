import { expect, type Page } from "@playwright/test";

export async function openCategoryFilters(page: Page) {
  await expect(page.getByRole("searchbox")).toBeEnabled();
  const toggle = page.getByRole("button", { name: "切换分类" });
  if (
    (await toggle.isVisible()) &&
    (await toggle.getAttribute("aria-expanded")) === "false"
  ) {
    await toggle.click();
  }
  return page.getByRole("group", { name: "菜品分类" });
}
