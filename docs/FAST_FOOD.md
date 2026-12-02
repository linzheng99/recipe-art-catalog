# 通用与品牌食品

图片可作相近食品的示意，营养按食物、品牌、地区及规格独立保存。品牌商品没有公开家庭配方，不为它们编造制作步骤或难度。

本批新增3张透明插画：牛肉汉堡、酥脆鸡肉汉堡、鸡块；薯条复用已有插画。通用成品分别采用USDA FDC 170694、170318、170718、170698，来源注明的酱料和烹调油已计入，不再重复加油。它们是美国通用快餐参考，不能默认为中国品牌产品的精确营养。

## 文件与公开入口

- `catalog/project-recipes.json` 与 `sources/recipes/`：通用食品范围资料，使用稳定的 `catalog-` 标识及 `entry_type=generic_food`，兼容已有菜谱读取方式，不虚构烹饪难度。
- `catalog/nutrition/profiles.json`：新增三个已核对USDA直接参考。旧菜谱与图片地址不变。
- `catalog/nutrition/foods.json`：11个通用食品参考（含7种酸奶）、1个仅提供可选粗估的干噎酸奶条目、7个麦当劳中国大陆产品及规格、2个肯德基中国大陆待补充条目、2个中国香港雪碧营养标签及5个康师傅桶装面规格。通用薯条与家庭版薯条分开，不修改原配方营养。
- `sources/nutrition/usda/`、`queries/`：USDA原始响应及检索缓存。
- `sources/nutrition/restaurant/mcdonalds-cn-20261106.json`：官网数值快照、字段位置、产品及规格编号、原页面SHA、获取日期及版本，不保存官方照片。
- `public/nutrition/index.json`、`index-lite.json`：两者均在 `foods` 数组提供食品记录，已有 `recipes`、`profiles` 的接口不变。
- `public/manifest.json`：相应插画包含 `food_references`；轻量图片目录只加 `food_count` 和品牌搜索词，完整食品信息随 `recipe_details.path` 按需加载。

28个食品条目包含与现有目录关联的通用食品，不额外计入菜谱数量。康师傅的五个规格在图鉴中各占一张卡片，沿用无品牌桶面插画。带有 `product_cards` 的插画在列表中用对应产品卡展示，可用 `?dish=<food.id>` 直达产品详情。肯德基和康师傅桶面的相关条目暂缺已核验的官方营养。

康师傅桶面提供可选的干态参考，放在 `fallback`。`basis=per_100g_as_sold` 指加水前、包含面饼与随附调料的每 100 克。接受粗估后，按 `per_package.grams` 对应的商品净含量读取 `per_package.nutrients`，或用每 100 克数值乘净含量再除以 100 换算。该值假设使用全部料包，品牌官方字段仍为未知。红烧牛肉、香辣牛肉、香菇炖鸡和鲜虾鱼板采用同一个日本食品成分表通用基准。159 克老坛酸菜大食桶采用条码相同的零售商数据，保留地区差异及未核验原标签的说明。[MEXT 干态方便面成分](https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=1_01057_7) · [同条码零售商商品页](https://hiyou.co/products/master-kong-big-bowl-noodle-pickled-cabbage-159g)

## 字段与计算

`food.id` 是独立食品标识，不能使用插画key代替。`artwork_key` 和 `images['256'/'512']` 指向图片；`illustration_match=generic_visual_reference` 明确它是通用外观示意。

`kind` 区分 `generic_food` 与 `branded_food`。品牌记录另有 `brand`、`market=CN-mainland`。同名海外产品、不同份型、加料版、套餐与单品不能自动合并。

| 情况 | 读取字段 | 计算方式 |
| --- | --- | --- |
| 通用食品，USDA每100g | `nutrition.basis=per_100g`、`per_100g` | 营养 × 实际可食克数 ÷ 100 |
| 品牌官方单份标签 | `nutrition.basis=per_serving`、`per_serving.nutrients` | 营养 × 所选规格的份数 |

四项营养分别处理 `null`。热量为kcal，其余为g。麦当劳官网原始能量为kJ，沿用官网算法 `Math.round(kJ / 4.184)`，不根据4/4/9改写热量。例如汉堡包为1039kJ，换算248kcal；两份为496kcal。

官网数组第0项虽含数字，但可见页面尚未确认它的重量单位，本批不据此猜测克数。`per_serving.grams=null`、`per_100g`四项全为null。补到可核验的标准份重并审核后，才可发布每100g换算；不能用通用汉堡重量补成“官方份重”。

`nutrition.method=official_label` 表示官网标签参考；`source` 保留官网URL、产品ID、规格ID、版本、获取日期和快照SHA。官网注明营养资料更新于2025年4月，2026年获取不代表资料在2026年修订；实际配方与份量仍可能变化。

肯德基官方未知时，`nutrition.status=unknown`、`source=null`。可选 `fallback` 明确 `requires_explicit_acceptance=true`、`estimation_level=food_group_proxy`，给出实际使用的通用食品、USDA来源、每100g数值及代理原因。它不是品牌官方数据，也不是插画通用默认值；使用方明确接受且提供实际克数后才可估算，不能把一份品牌汉堡直接换成通用数据。

雪碧与无糖雪碧使用中国香港的官方每 100 毫升标签，`market=HK`，两款各有独立食品 ID。沿用 `per_serving`，以 `milliliters=100` 标示标签基准。确认地区和规格后，用实际饮用毫升数除以 `milliliters` 后再乘标签营养。克数和每 100 克营养保留 `null`，官网没有公布日期时保留核对日期和快照摘要。[香港可口可乐官网雪碧标签](https://www.coca-cola.com/hk/zh/brands/sprite)

## 接入示例

沿用现有线上营养入口，部署后即可读取，无需新增服务或Key：

```js
const indexURL = 'https://linzheng99.github.io/recipe-art-catalog/nutrition/index-lite.json'
const index = await fetch(indexURL).then(r => {
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
})
const food = index.foods.find(f => f.id === 'food-mcd-cn-42-1')
// 必须由用户选择确认品牌、中国大陆地区及“1个”规格。
const imageURL = new URL('../' + food.images['256'], indexURL).href
const one = food.nutrition.per_serving
// one.label === '1个'; one.grams === null
// one.nutrients === { energy_kcal: 248, protein_g: 13, carbohydrate_g: 29, fat_g: 8 }
```

也可使用随站点发布的客户端：

```js
import { loadNutritionIndex, calculateFoodServings } from './nutrition/client.js'
const loaded = await loadNutritionIndex('https://linzheng99.github.io/recipe-art-catalog/manifest-lite.json')
if (loaded.status === 'available') {
  const food = loaded.index.foods?.find(f => f.id === 'food-mcd-cn-42-1')
  if (food) {
    const result = calculateFoodServings(food, 2, {
      confirmedFoodId: food.id,
      brand: 'McDonald’s 麦当劳',
      market: 'CN-mainland',
    })
    // available: 496kcal、蛋白质26g、碳水58g、脂肪16g。
  }
}
```

旧 `calculateNutrition(profile, grams, ...)` 继续处理每100g的菜谱方案，不接受 `official_label` 按份记录。品牌按份数据用 `calculateFoodServings`，不把缺失的每100g数据当作0。来源、地区、版本不匹配时保持未知或查其他来源。

## 同步、重跑与审核

```sh
# 同名快照只返回缓存，不重复联网，不覆盖旧数据。
npm run nutrition:brands -- mcdonalds-cn-20261106

# 更新时使用新的快照名（替换日期），输出仅为待审核候选。
npm run nutrition:brands -- mcdonalds-cn-YYYYMMDD
```

脚本只访问公开官网，不需要Key；超时、429和服务错误有限重试，失败不改现有来源。官网布局、字段数量、版本说明或能量算法变化时拒绝导入。构建与CI离线使用缓存。

1. 对比旧、新快照，核对产品名称、地区、规格、单位、数据日期及适用范围。候选生成不等于审核通过。
2. 在 `catalog/nutrition/foods.json` 更新明确选定的快照名与SHA，保存审核身份、日期及证据；份重无依据仍保留null。历史快照保留。
3. 食品稳定ID不因数值更新改变。产品或规格不同则新增ID；品牌差异不能用别名静默合并。
4. 运行 `npm run build`、`npm test`、`npm run check`、`npm run test:e2e`。生成JSON、覆盖报告、来源副本与详情摘要一并提交，先写摘要详情再更新入口。

独立规则版本为 `food_rules_version=food-reference-1.0.0`。`foods`参与营养索引内容版本计算，重跑相同来源应逐字相同。此前375条菜谱营养方案及已有图片摘要地址保持不变。
