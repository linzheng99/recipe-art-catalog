import { test, expect } from "@playwright/test";
import { openCategoryFilters } from "./category-filters";

test("原味熟禽类按不同部位查找并下载独立插画", async ({ page }) => {
  await page.goto("./catalog/?category=meat_dish");
  const search = page.getByRole("searchbox");
  for (const cut of [
    "鸡小腿",
    "全鸡腿",
    "火鸡腿",
    "鸡全翅",
    "鸡翅中",
    "鸡翅根",
    "鸭腿",
  ]) {
    await search.fill(cut);
    await expect(
      page.getByRole("button", {
        name: `查看原味烤${cut}插画详情`,
        exact: true,
      }),
    ).toBeVisible();
  }
  await page.getByRole("button", { name: "查看原味烤鸭腿插画详情" }).click();
  const dialog = page.getByRole("dialog", { name: "原味烤鸭腿" });
  await expect(dialog.getByText("项目整理食品参考")).toBeVisible();
  await expect(dialog.getByText(/鸭大腿和小腿连在一起/)).toBeVisible();
  await expect(dialog.getByText("暂缺可靠数据")).toBeVisible();
  await expect(
    dialog.getByRole("img", { name: "原味烤鸭腿" }),
  ).toHaveJSProperty("naturalWidth", 512);
  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: /下载 256 px/ }).click();
  expect((await download).suggestedFilename()).toBe(
    "roasted-duck-leg.256.webp",
  );
});

test("卤味与袋装按各自的名称查找，包装条目提供独立下载", async ({ page }) => {
  await page.goto("./catalog/");
  const search = page.getByRole("searchbox");
  for (const cut of ["鸡腿", "鸡翅", "鸭腿"]) {
    await search.fill(`卤${cut}`);
    await expect(
      page.getByRole("button", { name: `查看卤${cut}插画详情`, exact: true }),
    ).toBeVisible();
    await search.fill(`真空包装卤${cut}`);
    await expect(
      page.getByRole("button", {
        name: `查看袋装卤${cut}插画详情`,
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^查看.+插画详情$/ }),
    ).toHaveCount(1);
  }
  await page.getByRole("button", { name: "查看袋装卤鸭腿插画详情" }).click();
  const dialog = page.getByRole("dialog", { name: "袋装卤鸭腿" });
  await expect(dialog.getByText(/无品牌包装示意/)).toBeVisible();
  await expect(dialog.getByText("暂缺可靠数据")).toBeVisible();
  await expect(
    dialog.getByRole("img", { name: "袋装卤鸭腿" }),
  ).toHaveJSProperty("naturalWidth", 512);
  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: /下载 512 px/ }).click();
  expect((await download).suggestedFilename()).toBe(
    "pouched-braised-duck-leg.512.webp",
  );
});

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
  {
    key: "cooked-millet",
    name: "熟小米饭",
    query: "小米饭",
    kcal: "119",
    ingredients: "干小米 80 克",
  },
  {
    key: "homemade-black-rice-steamed-cake",
    name: "家常黑米蒸糕",
    query: "黑米糕",
    kcal: "265.6",
    ingredients: "干非糯黑米 110 克",
    difficulty: 2,
    estimated: true,
  },
  {
    key: "red-bean-songgao",
    name: "豆沙松糕",
    query: "江南豆沙松糕",
    kcal: "227.9",
    ingredients: "煮熟沥干的无盐赤小豆 95 克",
    difficulty: 2,
    estimated: true,
  },
  {
    key: "lean-pork-meatball-soup",
    name: "瘦肉丸汤",
    query: "瘦肉丸",
    kcal: "51.6",
    ingredients: "红薯淀粉 24 克",
    difficulty: 2,
    estimated: true,
  },
  {
    key: "chicken-vegetable-wrap",
    name: "鸡胸蔬菜卷饼",
    query: "全麦鸡胸卷饼",
    kcal: "152.3",
    ingredients: "强力全麦面粉 55 克",
    difficulty: 2,
    estimated: true,
  },
  {
    key: "multigrain-egg-jianbing",
    name: "杂粮鸡蛋煎饼",
    query: "杂粮煎饼",
    kcal: "217.0",
    ingredients: "黄色细玉米面 20 克",
    difficulty: 2,
    estimated: true,
  },
  {
    key: "celery-stir-fried-dougan",
    name: "芹菜炒豆干",
    query: "豆干炒芹菜",
    kcal: "123.3",
    ingredients: "西芹茎 220 克",
    difficulty: 2,
    estimated: true,
    proxy: true,
  },
  {
    key: "green-pepper-stir-fried-dougan",
    name: "青椒炒豆干",
    query: "青椒炒香干",
    kcal: "131.5",
    ingredients: "青甜椒 200 克",
    difficulty: 2,
    estimated: true,
    proxy: true,
  },
  {
    key: "cucumber-dougan-salad",
    name: "黄瓜拌豆干",
    query: "凉拌黄瓜豆干",
    kcal: "93.2",
    ingredients: "带皮黄瓜 220 克",
    estimated: true,
    proxy: true,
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

test("瘦肉丸汤可用键盘按各自一份或相同克数比较两种吃法", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./catalog/?dish=lean-pork-meatball-soup");
  const dialog = page.getByRole("dialog", { name: "瘦肉丸汤" });
  await expect(dialog.getByText("一人份营养估算 · 435g")).toBeVisible();
  await expect(dialog.getByText(/只吃肉丸并保留少量盘中蒸汁/)).toBeVisible();
  const broth = dialog.getByRole("region", { name: /^连汤吃/ });
  const solid = dialog.getByRole("region", { name: /^只吃肉丸/ });
  await expect(broth.getByText("约 224.6 kcal", { exact: true })).toBeVisible();
  await expect(dialog.getByText("默认参考", { exact: true })).toHaveCount(0);
  await expect(dialog.getByText("一人份营养估算 · 165g")).toBeVisible();
  await expect(
    dialog.getByText("约 223.3 kcal", { exact: true }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "相同克数" }).focus();
  await page.keyboard.press("Enter");
  await dialog.getByLabel("食用量", { exact: true }).fill("150");
  await expect(broth.getByText("约 77.4 kcal", { exact: true })).toBeVisible();
  await expect(solid.getByText("约 203.0 kcal", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "各自一份" }).click();
  await expect(solid.getByText("一人份营养估算 · 165g")).toBeVisible();
  await expect(broth.getByText("一人份营养估算 · 435g")).toBeVisible();
});

test("原味核桃仁是独立坚果条目，可按去壳净重换算和下载", async ({ page }) => {
  await page.goto("./catalog/");
  await (
    await openCategoryFilters(page)
  )
    .getByRole("button", { name: "坚果", exact: true })
    .click();
  await page.getByRole("searchbox").fill("核桃仁");
  await page.getByRole("button", { name: "查看原味核桃仁插画详情" }).click();
  const dialog = page.getByRole("dialog", { name: "原味核桃仁" });
  await expect(
    dialog.getByText("654 kcal / 100 g", { exact: true }),
  ).toBeVisible();
  await expect(dialog.getByText(/含核桃（树坚果）/)).toBeVisible();
  await expect(dialog.getByLabel(/预估难度/)).toHaveCount(0);
  await dialog.getByRole("spinbutton", { name: "食用量" }).fill("10");
  await expect(
    dialog.getByLabel("10g营养参考").getByText("约 65.4 kcal", { exact: true }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: /下载 256 px/ }).click();
  expect((await download).suggestedFilename()).toBe("plain-walnuts.256.webp");
});

test("Wikibooks 单品可搜索、下载，并显示固定原文与许可", async ({ page }) => {
  await page.goto("./catalog/");
  await page.getByRole("searchbox").fill("烤地瓜");
  await page.getByRole("button", { name: "查看原味烤红薯插画详情" }).click();
  const dialog = page.getByRole("dialog", { name: "原味烤红薯" });
  await expect(
    dialog.getByText("Wikibooks 中文改编 · CC BY-SA 4.0"),
  ).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: "查看原菜谱" }),
  ).toHaveAttribute(
    "href",
    "https://en.wikibooks.org/w/index.php?title=Cookbook:Baked_Sweet_Potatoes&oldid=4527285",
  );
  await expect(
    dialog.getByRole("link", { name: "CC BY-SA 4.0" }),
  ).toBeVisible();
  await expect(
    dialog.getByText("90 kcal / 100 g", { exact: true }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await dialog.getByRole("link", { name: /下载 256 px/ }).click();
  expect((await download).suggestedFilename()).toBe(
    "wikibooks-baked-sweet-potatoes.256.webp",
  );
});

for (const sample of [
  {
    query: "水煮鹰嘴豆",
    name: "清煮鹰嘴豆",
    category: "simple_vegetables",
    nutrition: "164 kcal / 100 g",
  },
  {
    query: "Mjeddrah",
    name: "黎巴嫩扁豆糙米炖饭",
    category: "staple",
    nutrition: "约 104.7 kcal / 100 g",
  },
  {
    query: "Ragi Dosa",
    name: "南印度指粟米薄饼",
    category: "breakfast",
    nutrition: "暂缺可靠数据",
  },
]) {
  test(`Wikibooks 第三批可按分类和别名查看：${sample.name}`, async ({
    page,
  }) => {
    await page.goto(`./catalog/?category=${sample.category}`);
    await page.getByRole("searchbox").fill(sample.query);
    await page
      .getByRole("button", { name: `查看${sample.name}插画详情`, exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: sample.name });
    await expect(
      dialog.getByText(sample.nutrition, { exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("link", { name: "查看原菜谱" }),
    ).toHaveAttribute(
      "href",
      /^https:\/\/en\.wikibooks\.org\/w\/index\.php\?.+&oldid=\d+$/,
    );
    await expect(
      dialog.getByRole("img", { name: sample.name }),
    ).toHaveJSProperty("naturalWidth", 512);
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
  await (
    await openCategoryFilters(page)
  )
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
  await expect(cards).toHaveCount(7);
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
