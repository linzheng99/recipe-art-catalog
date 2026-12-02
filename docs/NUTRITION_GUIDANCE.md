# 营养字段与搭配依据

本批引用核对日期为 2026-11-25。结构化来源维护在 catalog/nutrition/guidance.json，生成到营养索引和餐食目录的 guidance 字段。

## 引用范围

- [USDA FNIC](https://www.nal.usda.gov/programs/fnic) 提供食品成分与营养资料检索入口。实际数值按具体 FoodData Central 记录、版本与快照摘要追溯。
- [美国居民膳食指南 2025–2030，第10版，2026年1月](https://odphp.health.gov/our-work/nutrition-physical-activity/dietary-guidelines/current-dietary-guidelines) 提供全谷物、完整蔬果和多样化蛋白来源的搭配依据。项目示例份量由维护者整理，可按实际食用量调整。
- [FDA 营养成分标签说明](https://www.fda.gov/food/nutrition-facts-label/how-understand-and-use-nutrition-facts-label) 用于说明每份与整包装的关系，以及总糖、添加糖等字段含义。来源中每份的克数、毫升与包装净含量分别处理。标签上的一份表达通常食用量。

## 兼容追加字段

原有四项 per_100g 宏量营养继续使用。nutrition.additional_nutrients.per_100g 逐项保存以下值。

| 字段 | 含义 | 单位 |
| --- | --- | --- |
| total_sugars_g | 总糖，包含天然糖与添加糖 | g |
| added_sugars_g | 来源明确标示的添加糖 | g |
| fiber_g | 膳食纤维 | g |
| sodium_mg | 钠 | mg |
| saturated_fat_g | 饱和脂肪 | g |

每项均以100克可食部分为基准。USDA优先使用营养素1063，其缺失时使用2000作为总糖来源，添加糖使用1235，纤维1079，钠1093，饱和脂肪1258。日本成分表暂只提取已核对的纤维S列与钠X列，其他值保留null。韩国来源的额外营养素留待后续逐列核验。

原始缓存仍保存在 sources/nutrition。完整方案详情的 source_records[].additional_nutrients.evidence 保存营养素编号、单位或原表列号。

配方按各项已采用的可食克数加和，再除以已审核的成品重量。某食材的一项营养未知时，整份和每100克的该项也为null。recipe_total 表示整份配方总量，热加工的 retention_correction 为 not_applied，沿用现有家庭份假设。更新由 npm run build 生成，不能直接修改 public。

总糖、碳水和添加糖分别读取。缺少添加糖记录时保留null。不能把原味或0蔗糖名称转换成添加糖为0，也不能只用碳水推断低糖。此批未新增营养含量声称或标签法规判断。

## 应用读取

```js
const food = index.foods.find(f => f.id === "food-yogurt-plain-whole");
const values = food?.nutrition.additional_nutrients?.per_100g;
const grams = 150;
const totalSugars = values?.total_sugars_g == null
  ? null
  : values.total_sugars_g * grams / 100;
// 6.99克总糖，天然乳糖包含在内。
```

菜谱读取 recipes[].nutrition.additional_nutrients，存在多方案时在 nutrition_profiles 中独立选择。未知或不适用时使用方再查询实际品牌标签或其他适用来源。

meals/index.json 的 items[].nutrients 与 default_portion.nutrients 兼容新增总糖、添加糖和饱和脂肪，和已有钠、纤维一起计算。meals/client.js 对旧数据未提供的新字段按未知处理。

## 新搭配

当前23套默认整餐另有4种可选变体，保存在 meals[].variations，带独立 id、changes 和已计算的 default_portion。

- 燕麦全脂酸奶蓝莓，酸奶150克、蓝莓100克，燕麦沿用原搭配熟重。
- 燕麦低脂希腊酸奶草莓，酸奶150克，燕麦与草莓沿用默认可食量。
- 糙米豆腐豌豆碗，糙米150克、豌豆100克，豆腐与其他组成沿用原搭配。
- 金枪鱼糙米胡萝卜碗，糙米150克、胡萝卜100克，沥干金枪鱼沿用原搭配。

页面可一键应用变体，再调整用量或切换半份。插画展示原默认搭配，食品数值与已选组成联动。变体的份量属于项目示例。

## 更新与验证

来源字段变更时重新核验营养素编号、单位、基准与数据版本。生成规则版本为 additional-nutrients-1.0.0。执行 npm run build、npm test、npm run check，页面改动执行 npm run test:e2e。
