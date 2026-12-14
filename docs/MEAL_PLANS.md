# 日常餐食搭配

部署后，从站点根路径读取 `meals/index.json`。目录记录示例搭配，不保存会员输入。覆盖工作日早餐、食堂午餐、加班外卖、便利店应急和回家快手饭。工作日早餐六套、回家快手饭八套，其余场景各三套。

## 会员选餐

`meals[]` 包含购买渠道 `channel`、到手后的估计准备时间 `prep_minutes`、加热方式 `heat` 和具体点餐或备餐条件 `member_note`。准备时间以已注明的预制或熟食条件为准，不包含排队、配送、采购或前一天备餐。

`artwork.variants` 提供默认整餐的 256 和 512 px 透明 WebP。以站点根地址解析 `path`，例如 `new URL(plan.artwork.variants["256"].path, siteRoot)`。更换食材或克数后，插画仍示意默认搭配；品牌相关搭配采用通用无标识插画。

`slots` 描述主食、蛋白质食物、蔬果、饮品、配菜和油酱。每项有默认用量和可选替换，切换时应采用替换项自己的建议量。独立且标为 `optional` 的食材可以省略，例如另配蘸酱或酸奶碗上的核桃仁。卤牛肉、宫保鸡丁等成品配方中的油酱已经计入成品，省略额外蘸酱不会从成品里扣除它们。

小米核桃酸奶碗用熟小米而不是小米稀粥，核桃仁按去壳净重计；红薯鸡胸菠菜盘用蒸红薯作为主食，可换熟小米或熟糙米。两套均为可调整的家常搭配示例，默认克数不是个人减脂处方。

## 教练核对

- `method` 区分家庭参考、食堂或外卖估算、通用包装食品和品牌官方规格搭配。实际门店的做法、份重和配料需独立核对。
- `items` 为每项保留来源、适用范围、配料和已识别的过敏原。外购食物的配料不全或未核实则标为 `ingredient_status: "unknown"`。过敏原数组仅列已有记录，空数组不能据此判断安全；交叉接触保留为未知。教练筛选会排除配料未知的模板，但仍需核对实物标签与制作环境。
- 钠的单位为 mg，纤维为 g。仅在匹配的来源有数据时填值；任一实际使用项的某个营养素未知时，整餐该项也为 `null`。另配食材设为 0 时不参与计算。
- `default_portion` 是整份估算。按克录入的食材以当前来源所述可食状态为准，品牌官方规格使用份数。如果任何采用的规格没有已核实克重，整餐的 `grams` 保留为 `null`。
- 替换后的 `amount` 使用所选食物的 `items[item_id].unit`。如在组成、替代项或 `changes` 中显式传入 `unit`，须与该单位一致。计算器拒绝单位冲突，不自动换算毫升、克和份。

## 接入示例

```js
import { calculateMeal, matchesMeal } from "./meals/client.js";

const catalog = await fetch(new URL("meals/index.json", siteRoot)).then(r => r.json());
const plan = catalog.meals.find(p => p.id === "canteen-chicken-rice");
const result = calculateMeal(plan, catalog.items, {
  staple: { item_id: "corn", amount: 130 },
  protein: { amount: 150 },
  sauce: { amount: 0 },
});
const half = calculateMeal(plan, catalog.items, {}, 0.5);
const fits = matchesMeal(plan, result, { maxMinutes: 10, minProtein: 30 });
```

每项克重乘其每 100 克值再除以 100；官方规格则按选定的份数乘标签值。整餐份量缩放使用最后一个参数，改配方使用逐项变更。组件来源里的 `recipe_id`、`profile_id`、`food_id` 可用于追溯，`nutrition_version` 对应构建时的营养索引版本。

Mealora 单独记品牌食品时，可直接读取现有 `nutrition/index-lite.json` 的 `foods[]`。用具体 `food_id`、`brand`、`market` 及 `nutrition.per_serving.label` 核对规格，再调用 `nutrition/client.js` 的 `calculateFoodServings`。肯德基等尚无已审核官方标签的条目仍会返回待补充，通用代理须显式确认。详情见 [品牌食品目录](FAST_FOOD.md)。

四种新搭配保存在 `variations` 中，使用 `calculateMeal(plan, items, variation.changes)` 重算。页面提供一键切换，整餐插画继续示意默认组成。来源定义与字段说明见 [营养字段与搭配依据](NUTRITION_GUIDANCE.md)。

源数据维护在 `catalog/meals.json`，构建从已审核营养索引和固定成分表快照解析食材。修改组成、可替换项、品牌规格或配料范围时，重新审核源数据并运行 `npm run build`。

整餐插画的提示词和审核状态记录在 `sources/prompts/PROJECT_MEAL_ARTWORK_*.json`，PNG 原稿保存在 `sources/artwork/originals/meals/`。使用 `scripts/food-artwork/review.py --queue <队列> sheet` 查看原稿和 44px 预览。通过后，用 `scripts/food-artwork/publish-meals.py <队列> <审核 JSON> --reviewed-at YYYY-MM-DD` 登记和压图，再运行 `npm run build`。发布时保留已有摘要图片。

## 版本与完整性

两个图片清单均提供 `meal_catalog`。独立页面可请求内容相同的描述 `meals/descriptor.json`，避免为看整餐下载图片清单。描述里的 `path` 固定为相对站点根目录的 `meals/index.json`。先核对 `nutrition_version` 与已加载的 `nutrition_catalog.version`，再按响应原始字节验证 `bytes` 和 `sha256`，解析后核对整餐 `version` 及营养版本。内容版本沿用去掉顶层 version 后以原键序 JSON.stringify 的 SHA-256 前 16 位。独立入口没有外部营养目录时仅核对描述和正文，合并其他数据前仍须核对其版本。

旧清单没有描述或独立描述返回 404 时，可直接读取旧入口，仍校验内容版本、搭配引用并复算。声明的描述损坏时显示重试。仅复用同一地址、清单版本、营养版本、整餐版本及摘要的成功结果。可选项的 0 表示省略，其他项的 0 非法。用 `resolveMealChoice` 取当前替换的建议量，用 `calculateMeal` 复算默认与每种变体，单位只允许克和标准份。构建、网页与发布验收共用 `src/lib/meal-integrity.mjs`。
