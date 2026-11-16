import { test, expect } from "@playwright/test";

for (const sample of [
  {
    key: "plain-oatmeal",
    name: "原味燕麦粥",
    query: "燕麦",
    kcal: "71",
    ingredients: "干燕麦片 80g",
  },
  {
    key: "fried-egg",
    name: "煎蛋",
    query: "煎鸡蛋",
    kcal: "196",
    ingredients: "鸡蛋 2 个",
  },
  {
    key: "longjiang-pork-rice",
    name: "隆江猪脚饭",
    query: "隆江",
    kcal: "140.8",
    ingredients: "500g，每份250g",
    difficulty: 3,
    estimated: true,
  },
  {
    key: "wenzhou-pork-offal-rice-noodles",
    name: "温州猪脏粉",
    query: "猪脏粉",
    kcal: "64.1",
    ingredients: "猪血块 100 克",
    difficulty: 2,
    estimated: true,
    proxy: true,
  },
  {
    key: "lanzhou-beef-lamian",
    name: "兰州牛肉拉面",
    query: "兰州拉面",
    kcal: "106.6",
    ingredients: "熟牛腱瘦肉片 160 克",
    difficulty: 4,
    estimated: true,
  },
  {
    key: "shaxian-peanut-noodles",
    name: "沙县花生酱拌面",
    query: "沙县拌面",
    kcal: "161.7",
    ingredients: "花生酱 32 克",
    difficulty: 2,
    estimated: true,
  },
  {
    key: "beef-stir-fried-lamian",
    name: "牛肉炒拉面",
    query: "炒拉面",
    kcal: "169.8",
    ingredients: "生牛里脊瘦肉（修去可见脂肪） 180 克",
    difficulty: 3,
    estimated: true,
  },
  {
    key: "egg-stir-fried-knife-cut-noodles",
    name: "鸡蛋炒刀削面",
    query: "炒刀削面",
    kcal: "171.1",
    ingredients: "生鸡蛋可食部分（去壳） 140 克",
    difficulty: 3,
    estimated: true,
  },
  {
    key: "tomato-egg-rice-bowl",
    name: "番茄炒蛋盖浇饭",
    query: "西红柿炒鸡蛋盖饭",
    kcal: "116.7",
    ingredients: "鲜鸡蛋（去壳） 180 克",
    difficulty: 2,
    estimated: true,
  },
  {
    key: "black-pepper-beef-rice-bowl",
    name: "黑椒牛肉盖浇饭",
    query: "黑椒牛柳盖饭",
    kcal: "127.6",
    ingredients: "生牛里脊瘦肉（修去可见脂肪） 220 克",
    difficulty: 3,
    estimated: true,
  },
  {
    key: "huangmen-chicken-rice-bowl",
    name: "黄焖鸡盖浇饭",
    query: "黄焖鸡米饭",
    kcal: "109.5",
    ingredients: "生鸡腿净肉（去骨去皮） 220 克",
    difficulty: 3,
    estimated: true,
  },
  {
    key: "di-san-xian-rice-bowl",
    name: "地三鲜盖浇饭",
    query: "地三鲜盖饭",
    kcal: "106.6",
    ingredients: "去皮蒸熟的土豆 200 克",
    difficulty: 3,
    estimated: true,
  },
  {
    key: "caffe-latte",
    name: "拿铁咖啡",
    query: "拿铁",
    kcal: "53.2",
    ingredients: "原味全脂牛奶（加热打泡后净重） 204 克",
    difficulty: 1,
    estimated: true,
  },
]) {
  test(`项目菜谱可搜索、查看来源正文营养并下载：${sample.name}`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({
      colorScheme: sample.key === "fried-egg" ? "dark" : "light",
    });
    await page.goto("./catalog/");
    await page.getByRole("searchbox").fill(sample.query);
    await page
      .getByRole("button", { name: `查看${sample.name}插画详情`, exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: sample.name, level: 2 }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("img", { name: sample.name }),
    ).toHaveJSProperty("naturalWidth", 512);
    await expect(
      dialog.getByText("项目整理菜谱", { exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByLabel(`项目 预估难度：${sample.difficulty ?? 1} 星`),
    ).toBeVisible();
    await expect(
      dialog.getByText(sample.ingredients, { exact: false }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("link", { name: "查看原菜谱", exact: true }),
    ).toHaveAttribute(
      "href",
      new RegExp(
        `recipe-art-catalog/blob/main/sources/recipes/${sample.key}\\.md$`,
      ),
    );
    await expect(
      dialog.getByText(
        `${sample.estimated ? "约 " : ""}${sample.kcal} kcal / 100 g`,
        { exact: true },
      ),
    ).toBeVisible();
    if (sample.proxy) {
      await expect(
        dialog.getByRole("region", { name: "营养参考（同类食物估算）" }),
      ).toBeVisible();
      await expect(
        dialog.getByText("暂无通用默认参考", { exact: false }),
      ).toBeVisible();
    }
    const download = page.waitForEvent("download");
    await dialog.getByRole("link", { name: /下载 256 px/ }).click();
    expect((await download).suggestedFilename()).toContain("256");
    await dialog
      .getByRole("heading", { name: sample.name, level: 2 })
      .scrollIntoViewIfNeeded();
    await page.screenshot({ path: testInfo.outputPath(`${sample.key}.png`) });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}

test("韩式麻辣烫可用韩文查找，门店抽样与通用营养分开展示", async ({ page }) => {
  await page.goto("./catalog/");
  await page.getByRole("searchbox").fill("마라탕");
  await page
    .getByRole("button", { name: "查看韩式麻辣烫插画详情", exact: true })
    .click();

  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("img", { name: "韩式麻辣烫" }),
  ).toHaveJSProperty("naturalWidth", 512);
  await expect(dialog.getByText("暂缺可靠数据")).toBeVisible();
  await expect(dialog.getByText(/976 千卡/)).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "韩国消费者院抽样结果" }),
  ).toHaveAttribute("href", /^https:\/\/www\.kca\.go\.kr\//);

  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: /下载 256 px/ }).click();
  expect((await download).suggestedFilename()).toBe("korean-malatang.256.webp");
});

test("水果可独立筛选，苹果显示单项食品成分表参考", async ({ page }) => {
  await page.goto("./catalog/");
  await page
    .getByRole("group", { name: "菜品分类" })
    .getByRole("button", { name: "水果", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /^查看.+插画详情$/ }),
  ).toHaveCount(24);
  await page.getByRole("button", { name: "再看看更多菜品" }).click();
  await expect(
    page.getByRole("button", { name: /^查看.+插画详情$/ }),
  ).toHaveCount(32);
  await expect(
    page.getByRole("button", { name: "查看牛油果插画详情" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "查看苹果插画详情", exact: true })
    .click();

  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("region", { name: "营养参考", exact: true }),
  ).toBeVisible();
  await expect(dialog.getByText(/生带皮苹果果肉，去芯/).first()).toBeVisible();
  await expect(dialog.getByText("家庭配方估算，非实测")).toHaveCount(0);
});

test("简做蔬菜筛选区分同种食材的生重与熟重条目", async ({ page }) => {
  await page.goto("./catalog/?category=simple_vegetables");
  await page.getByRole("searchbox").fill("大白菜");
  await expect(
    page.getByRole("button", { name: "查看大白菜插画详情" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "查看清水煮大白菜插画详情" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/可食熟重，沥水称量/).first()).toBeVisible();
});

test("一人餐按每份热量与蛋白质排序，打开详情可切换份重", async ({ page }) => {
  await page.goto("./catalog/");
  const group = page.getByRole("group", { name: "一人餐" });
  await group.getByRole("button", { name: "一人餐", exact: true }).click();
  const cards = page.getByRole("button", { name: /^查看.+插画详情$/ });
  await expect(cards).toHaveCount(4);
  await group.getByRole("button", { name: "每份热量从低到高" }).click();
  const calories = (await cards.allTextContents()).map((text) =>
    Number(text.match(/每份约 (\d+) kcal/)?.[1]),
  );
  expect(calories.every(Number.isFinite)).toBe(true);
  expect(calories).toEqual([...calories].sort((a, b) => a - b));
  await group.getByRole("button", { name: "每份蛋白质从高到低" }).click();
  const protein = (await cards.allTextContents()).map((text) =>
    Number(text.match(/蛋白质 ([\d.]+)g/)?.[1]),
  );
  expect(protein.every(Number.isFinite)).toBe(true);
  expect(protein).toEqual([...protein].sort((a, b) => b - a));

  await page
    .getByRole("button", { name: "查看鸡胸西兰花糙米饭插画详情" })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("食用量")).toHaveValue("413");
  await expect(dialog.getByText("一人份营养估算 · 413g")).toBeVisible();
  await dialog.getByRole("button", { name: "150g", exact: true }).click();
  await expect(dialog.getByText("150g 营养参考（估算）")).toBeVisible();
});
