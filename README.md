# Recipe Art Catalog

一个 Q 版菜谱插画图鉴，提供透明插画下载、菜谱查阅和有来源的营养参考，也可作为其他应用的图片与数据源。

目前收录 **562 张菜谱与食品插画，覆盖 563 条参考**，包括 HowToCook 菜谱、Wikibooks Cookbook 中文改编及项目整理的食品与家常菜。另有 **23 张独立整餐插画**及通用与品牌食品营养目录。

[在线浏览](https://linzheng99.github.io/recipe-art-catalog/)

## 功能

- **查找菜谱**：从「菜谱分类」按专属封面浏览菜品、食品和专题，也可在图鉴按菜名、别称、拼音和首字母搜索，并组合分类与烹饪难度筛选。「简做蔬菜」汇总白灼、清水煮和清蒸的配菜。一人餐支持按每份热量或蛋白质排序。
- **查看做法**：展示菜品介绍、食材用量、制作步骤及原菜谱链接。
- **下载插画**：提供 256 / 512 px 透明 WebP，支持分享具体菜品、复制公共生成 Prompt。
- **查看营养**：展示每 100g 热量、蛋白质、碳水和脂肪，可按食用克数换算，并查看估算依据与来源。详情另列来源已提供的总糖、添加糖、纤维、钠和饱和脂肪。
- **搭配整餐**：浏览独立整餐插画，按早餐、食堂、外卖、便利店和快手晚饭选餐。换食材、调克数或去掉另配酱汁后即时重算。
- **跨设备使用**：适配手机浏览，支持键盘操作和深色模式。

## 本地运行

需要 Node.js 22.14 或更高版本。

```sh
npm ci
npm run dev
```

打开 [http://127.0.0.1:4174](http://127.0.0.1:4174)。

首页位于 `/`，菜谱分类位于 `/categories/`，菜谱图鉴位于 `/catalog/`，日常餐食搭配位于 `/meals/`。分类可通过 `catalog/?category=aquatic` 这样的地址分享，具体菜品通过 `catalog/?dish=菜品key` 分享。各页面都支持在 GitHub Pages 仓库子路径下直接打开。

构建并预览：

```sh
npm run build
npm run preview
```

构建产物位于 `dist/`，可部署到 GitHub Pages 或其他静态托管平台。

## 数据接入

公开 JSON 随站点发布，无需 API Key。

点击页眉的「数据接入」可查看读取示例，下载轻量目录、完整目录和整餐搭配 JSON。

| 文件                                                          | 用途                                                                      |
| ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [manifest-lite.json](public/manifest-lite.json)               | 推荐的图片目录，包含菜品标识、别名、搜索词、分类、图片地址及详情入口。    |
| [nutrition/index-lite.json](public/nutrition/index-lite.json) | 推荐的营养目录，按 `recipe_id` 提供营养值、适用条件、来源版本和详情入口。 |
| [manifest.json](public/manifest.json)                         | 完整图片目录，另含菜谱正文及历史生成 Prompt。                             |
| [nutrition/index.json](public/nutrition/index.json)           | 完整营养目录，另含方案列表及评估记录。                                    |
| [meals/index.json](public/meals/index.json)                   | 场景餐食搭配、默认用量、可选替换、配料、营养及出处。 |
| [meals/descriptor.json](public/meals/descriptor.json)         | 独立整餐入口的相对路径、整餐版本、营养版本、字节数和 SHA-256。 |

线上地址以站点根目录为基准，例如 [manifest-lite.json](https://linzheng99.github.io/recipe-art-catalog/manifest-lite.json)。图片及详情的相对路径使用 `new URL(path, manifestURL)` 解析。公开目录保持 `schema_version=1`，菜品 `key`、`recipe_ids` 和已有图片摘要地址保持稳定。

构建时逐字段核对默认营养和已审核方案，公开客户端校验轻量与完整索引中的方案 ID、所属菜谱和默认关系。`profile_ids` 列出可选方案，`nutrition.status` 为 `unknown` 时不能按列表顺序或 ID 推断默认值。例如瘦肉丸汤可按各自一份或相同克数比较连汤和只吃固形物两种吃法。

首次对接可先运行 [Mealora 离线样例](docs/MEALORA_INTEGRATION.md#离线验证接入)。各入口的字节预算、构建计时、数据兼容性和验证结果见[目录重构验收记录](docs/CATALOG_REFACTOR.md)。

## 营养参考

563 条菜谱与通用食品中，57 条有 USDA 直接参考，479 条经计算路径发布，其中 50 条为单项食品成分表换算、27 条使用同类食物代理。另有 27 条暂缺适用的营养参考，详见覆盖报告。韩式麻辣烫详情另有韩国门店整份抽样参考。菜谱营养以 **每 100g 成品可食部分** 为基准，估算用量与成品重量假设可追溯，不代表实际摄入的精确营养。

营养 JSON 的独立 `foods` 数组包含11个 USDA 通用食品参考（含7种酸奶）、7个麦当劳中国大陆产品及规格的官方每份参考、2个中国香港雪碧的官方每100毫升参考，另有2个肯德基条目保留官方待补充状态，并提供需主动接受的通用粗估。5个康师傅桶面规格可单独查找，详情提供需确认使用的干态整桶估算。原味干噎酸奶暂缺适用的直接参考，本目录提供需确认使用的希腊酸奶粗估。品牌只公布或核实到每份数据时，读取 `nutrition.per_serving`；份重未确认时 `grams` 和每100g数值保持 `null`，不按图片估重。详见 [通用与品牌食品接入](docs/FAST_FOOD.md)。

Mealora 服务端配置 `FOOD_ARTWORK_MANIFEST_URL` 和 `FOOD_NUTRITION_MANIFEST_URL` 指向 `manifest-lite.json`，再从清单的 `nutrition_catalog` 读取营养索引。其他应用也可以直接读取 `nutrition/index-lite.json`，按 `recipe_id` 查找 `recipes[].nutrition.per_100g`，无需拼接原始食材数据。营养匹配须独立核对做法和适用条件；默认方案为 `unknown` 时，可从 `nutrition_profiles` 选择适用方案，无法匹配时回退到其他来源。缺失营养素保留 `null`。生食材与熟菜使用各自的 `recipe_id`，可通过 `nutrition.match.state` 和 `nutrition.match.cooking_method` 核对。兼容字段 `reference_kind=single_food_composition` 表示以单项食品成分表为基准。一人餐同时提供 `nutrition.per_serving`，包含示例配方的整份克数和营养总量。

- [应用接入与回退示例](docs/MEALORA_INTEGRATION.md)
- [整餐搭配数据与调整方式](docs/MEAL_PLANS.md)
- [数据生成、审核与发布流程](docs/NUTRITION.md)
- [USDA Key 配置与调用工具](docs/USDA_CLIENT.md)
- [营养覆盖报告](catalog/NUTRITION_COVERAGE.md)

其他营养素兼容追加在 `nutrition.additional_nutrients.per_100g`，包含 `total_sugars_g`、`added_sugars_g`、`fiber_g`、`sodium_mg`、`saturated_fat_g`。未知值逐项保留 `null`。详情按当前食用克数换算，轻量图片目录通过详情文件按需加载这些字段。总糖包含天然糖与添加糖，添加糖属于总糖的一部分。来源入口与定义说明见 [营养字段与搭配依据](docs/NUTRITION_GUIDANCE.md)。

### 计算公式

点击页眉「数据接入」旁的「热量公式」，可查看计算步骤、份量示例和 4/4/9 校验的用途。

以下公式对热量、蛋白质、碳水和脂肪分别计算。热量单位为 `kcal`，其余三项单位为 `g`，重量均指可食部分。

| 计算内容         | 公式                                                                      |
| ---------------- | ------------------------------------------------------------------------- |
| 液体体积转重量   | `可食克数 = 体积（ml）× 密度（g/ml）`                                     |
| 单项食材营养     | `食材营养 = 食材每100g营养 × 可食克数 ÷ 100`                              |
| 整份配方营养     | `整份营养 ≈ 各项食材营养之和`                                             |
| 成品每100g营养   | `每100g营养 ≈ 整份营养 ÷ 成品可食总重量 × 100`                            |
| 指定食用份量营养 | `该份营养 = 每100g营养 × 食用克数 ÷ 100`                                  |
| 冷拌成品重量     | `成品重量 = 各项可食食材重量之和`，仅适用于全部保留、称重后无加热的情况。 |

例如，项目中糖醋里脊的整份估算热量为 `1075.11 kcal`，假设成品重量为 `600g`：

```text
每100g热量 = 1075.11 ÷ 600 × 100 = 179.185 kcal
食用200g热量 = 179.185 × 200 ÷ 100 = 358.37 kcal
```

计算还遵守以下规则：

- **未知值独立处理**：任一食材某项营养为 `null`，整份及每100g的该项结果也为 `null`，其他已知项仍可计算；成品重量未知时，不生成每100g营养。
- **重量与基准一致**：食材净重的生熟状态须与来源数据一致；液体密度须有来源和适用条件，不能统一按 `1ml = 1g`。热加工成品重量单独记录，不直接用原料重量之和代替；2–3人家庭份属于明确的用量和成品重量假设，非实测。
- **只计最终食用部分**：油炸仅计最终保留食用的油、裹粉和调味汁。当前配方估算未做烹饪损失校正。
- **热量合理性检查**：粗略折算 `E = 蛋白质×4 + 碳水×4 + 脂肪×9`；四项均已知且与来源热量的差值超过 `max(10 kcal, 来源热量×20%)` 时提示复核，保留来源热量。
- **质量合理性检查**：每100g中，已知的蛋白质、碳水和脂肪合计不得超过 `105g`，容许标签取整的小幅误差；缺失项不因此补0。

实现见 [营养计算规则](scripts/nutrition-model.mjs)、[份量换算](src/lib/nutrition-portion.ts) 和 [热量检查](scripts/nutrition-catalog.mjs)。

## 来源

菜谱资料主要来自 [Anduin2017/HowToCook](https://github.com/Anduin2017/HowToCook)，遵循上游 Unlicense；项目补充菜谱单独标明来源。新增流程见 [项目菜谱维护](docs/PROJECT_RECIPES.md)。插画由 AI 独立生成。

[Wikibooks Cookbook 菜谱](docs/WIKIBOOKS_COOKBOOK.md)按固定修订分批改编，正文适用 CC BY-SA 4.0，独立插画不沿用来源图片。

营养参考主要采用 USDA FoodData Central 公共领域（CC0）数据，部分食材补充日本文部科学省及韩国 RDA 官方食物成分表。本项目独立整理与估算，不是来源机构的官方产品。

品牌食品参考独立注明品牌、地区、规格与官网来源，不将海外同名产品或通用估算标成中国大陆官方数据。

各类内容的来源与许可范围见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 自由使用

任何人均可免费使用本项目的独立插画、新增代码、生成提示词和自行维护的目录内容，包括个人或商业用途，允许复制、修改和分发，无需另行申请。授权说明见 [LICENSE](LICENSE)；第三方内容继续遵循各自原有许可。

### 跨项目目录入口

从 `manifest-lite.json` 读取 `schema_version`、`version`、`versions` 和 `resources`。离线核对可先取 `manifest-lite.integrity.json`，对照入口原始字节长度和 SHA-256。所有路径相对于发布根目录。每次获取模块后先验证字节数与摘要，校验失败保留上次完整缓存。

`versions.catalog` 保留食谱目录版本。`versions.nutrition` 对应营养计算依据，`versions.meals` 对应配餐模板。旧的 `nutrition_catalog.lite` 和 `meal_catalog` 继续可用，分别与 `resources.nutrition_lite`、`resources.meals` 指向同一份文件。配餐的 `nutrition_version` 必须与所用营养版本一致。用户份量、品牌选择和记录仍由接入方保存。

## 自动更新与发布验证

默认分支发布后，可通过同目录的 `manifest-lite.integrity.json` 检查更新。先比较其中的 SHA-256，再核验 `manifest-lite.json` 的长度、摘要及各模块版本。按 `resources` 的相对路径读取所需模块，复用摘要未变的内容。只有整套数据通过校验才切换，遇到 CDN 缓存尚未更新时保留上一版并稍后重试。媒体按需加载。

运行 `npm run build` 和 `node scripts/verify-release.mjs` 检查发布产物。Pages 工作流上传前校验声明的 JSON 资源，部署后再核对公开入口与本次构建摘要。部署后的检查失败会标记工作流失败，不会撤回已上线的静态文件。
