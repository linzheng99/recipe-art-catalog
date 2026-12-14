# 目录重构验收记录

2026-12-14 在本地以 `c354b1f` 为基线，使用既有审核记录和食物成分快照。版本仍为 `schema_version=1`。本次没有更改来源、审核结论、稳定 ID、图片、历史详情或营养值。

## 提交与回归验证

每项提交前均通过 `npm run build`、`npm test`、`npm run check`。表中测试数分别为 Node、Vitest 和该次运行的 Playwright 用例数。横线表示该次没有单独运行浏览器测试。

| 提交 | 改动和验证重点 | Node | Vitest | 浏览器 |
| --- | --- | ---: | ---: | ---: |
| `3ce1755` | 默认营养逐字段比对，定位菜谱、方案与错误字段 | 91 | 28 | — |
| `dea425e` | 构建与独立客户端共用校验，拒绝完整索引及重算摘要后的轻量索引中的失效引用 | 97 | 28 | 28 |
| `59ca2b6` | 按 ID 分组，复用已核验文件，确认数据产物无差异 | 98 | 28 | — |
| `f441e39` | 拆分图鉴类型、解析、搜索与路径处理，保留原有导出 | 98 | 28 | 28 |
| `648d891` | 拆分整餐请求、筛选、列表、编辑、替换、结果，共用计算逻辑 | 98 | 28 | 16 |
| `da951c8` | 整餐版本与摘要、缓存切换、组成关系、份量复算和发布检查 | 101 | 30 | 34 |
| `4b8b6c0` | 营养适用范围、两种吃法比较、子目录详情读取 | 101 | 31 | 158 |
| `c0935ff` | 恢复轻量方案的 `profile_id`，校验单位、来源与详情描述 | 103 | 31 | 28 |
| `feb4445` | 按未压缩 UTF-8 字节数检查每份目录，验证上限边界 | 104 | 31 | 12 |
| `37e1ae5` | 离线样例、公开客户端接入和样例可重复生成检查 | 110 | 31 | — |
| `daf07ad` | 替换后校验显式单位，拒绝把未知毫升数当作克数 | 111 | 31 | 12 |

## 复现与修复依据

1. 在真实完整索引的内存副本里，仅将一条默认项的 `nutrition.per_100g.energy_kcal` 加 1，基线的 `createNutritionLite` 仍成功。现在 [完整性校验函数](../src/lib/nutrition-integrity.mjs) 会报告菜谱 ID、方案 ID 及该字段路径。默认投影仅允许额外的 `profile_id`，其值必须等于原方案 `id`。其余字段递归比较，忽略对象键顺序，保留数组顺序、缺失、零和 `null` 的区别。范围、来源版本、计量口径和详情摘要也在比对范围内。见[投影回归测试](../tests/nutrition-lite.test.mjs)。
2. 在完整索引和轻量索引中分别将 `profile_ids` 的一个元素替换成不存在的 ID。轻量副本重新计算了字节数和 SHA-256，两种入口在基线均能返回 `available`。现在 [公开客户端测试](../tests/nutrition-integrity.test.mjs) 要求返回 `fallback`、`reason=invalid_or_mixed_version` 和可定位的 `issue`。声明了轻量文件时，读取失败不会再请求其他版本。轻量文件只有一份默认值，原方案逐字段比对在构建与读取完整索引时完成。
3. 直接导入 [nutrition/client.js](../public/nutrition/client.js)，校验轻量恢复的方案仍带有原有 `profile_id`。未被当前行引用的历史方案可留在完整索引中，但不得作为选项返回。对本地历史中的 15 份完整营养索引执行关联校验，全部通过。
4. 给整餐变体的酸奶替换项额外声明 `unit=ml`，此前会沿用克数计算。现在[目录解码](../tests/meal-integrity.test.mjs)和[直接计算](../tests/meal-planner.test.mjs)都拒绝冲突的单位。即使重新计算内容版本和传输摘要，也会检查替换关系并复算每种变体与默认整份的重量、各营养素及过敏原状态。

## 数据与体积

相对基线，完整与轻量营养索引、整餐正文逐字节相同。两个图片清单仅剔除双方的顶层 `version` 和新版的 `meal_catalog` 后逐字段深比较，结果一致。`catalog/`、`sources/`、`public/assets/` 和 Actions 工作流没有 Git 差异。营养变化摘要为新增 0、调整 0、移除 0。

562 张插画覆盖 563 条菜谱和食品参考，其中 535 条有明确默认方案，1 条有多个方案且无默认，27 条没有适用方案。共 537 个营养方案，独立 `foods` 数组有 28 项，整餐有 23 项。逐条核对覆盖 `key`、`recipe_ids`、`recipe_id`、`profile_ids`、默认值、单位、来源、适用范围、审核状态和详情地址。

每个目录单独限制为 8 MiB，即 8,388,608 字节。以下统计包含文件原有格式与末尾换行。

| 路径 | 基线字节 | 当前字节 | 可用余量（字节） |
| --- | ---: | ---: | ---: |
| `manifest-lite.json` | 1,186,532 | 1,186,734 | 7,201,874 |
| `nutrition/index-lite.json` | 1,586,883 | 1,586,883 | 6,801,725 |
| `manifest.json` | 7,753,677 | 7,753,916 | 634,692 |
| `nutrition/index.json` | 4,592,341 | 4,592,341 | 3,796,267 |
| `meals/index.json` | 132,319 | 132,319 | 8,256,289 |
| `meals/descriptor.json` | — | 187 | 8,388,421 |

两个图片清单兼容追加 `meal_catalog`，包含相对路径、整餐版本、依赖的营养版本、字节数与 SHA-256。轻量清单增加 202 字节，带缩进的完整清单增加 239 字节，两者的目录版本从 `86831b00ba81ddaf` 变为 `babefb764e771acb`。独立整餐页按需获取同一描述的 187 字节副本。营养版本仍为 `f2fbc621b73b06df`，整餐版本仍为 `206ec03ba95788d8`。既有 256 / 512 像素 WebP 的上限仍为 24 / 64 KiB。

## 构建与扩展

使用 Node.js 22.17.0、相同全量快照和已有输出目录，分别运行基线与最终代码的 `/usr/bin/time -p node scripts/build.mjs`。两份代码使用独立的输出目录，每轮先基线后新版。计时为本机实际经过的秒数，包含数据计算、校验和静态文件读写。

| 版本 | 第一次 | 第二次 | 第三次 | 中位数 |
| --- | ---: | ---: | ---: | ---: |
| `c354b1f` | 1.76 | 1.36 | 1.39 | 1.39 |
| `daf07ad` | 1.13 | 1.04 | 1.06 | 1.06 |

此次数据构建中位数减少约 24%。结果受文件缓存和系统负载影响，未测全新机器的冷启动。包含 TypeScript 与 Vite 的 `npm run build` 在最终代码上连续两次用时 5.52 和 5.57 秒。分别对 `catalog/` 42 个、`public/` 3,736 个、`dist/` 3,748 个文件按相对路径排序并计算 SHA-256，两次清单完全相同。发布时另行生成的 `nutrition/changes.json` 在比对之后写入。

- [数据构建](../scripts/nutrition-catalog.mjs)按菜谱、方案和配图建立索引，一对一关系拒绝重复，一对多关系保留原始顺序。读取快照、营养计算、公开投影和覆盖报告分别由 `nutrition-input`、`nutrition-model`、`nutrition-projection` 和 `nutrition-report` 处理。[输出模块](../scripts/catalog-output.mjs)每批处理最多 16 个任务，已核验且内容相同的详情跳过写入，详情完成后再更新入口。
- 图鉴保留 [catalog.ts](../src/lib/catalog.ts) 导出。整餐页面组合[独立组件](../src/components/meals/)，[请求状态](../src/hooks/use-meal-catalog.ts)与[按版本缓存](../src/lib/meal-catalog.ts)分开。筛选、当前食材和份量保留在使用它们的组件内。
- 增加吃法时使用独立、已审核的方案 ID 与匹配范围，按需提供份量。没有明确默认值时保留 `unknown`。新增整餐变体在源目录指定可替换项与 `changes`，共用 [calculateMeal](../src/lib/meal-planner.mjs) 重算。扩展单位时同步更新类型、单位校验、换算规则与测试。

## Mealora 接入边界

建议先跑[独立样例](MEALORA_INTEGRATION.md#离线验证接入)。样例清单 967 字节，营养索引 15,920 字节。生产读取优先走轻量清单和轻量营养索引，合计 2,773,617 字节，图片、正文与营养详情按需加载。

| 需求 | 图鉴可直接提供 | Mealora 仍需接入 |
| --- | --- | --- |
| 图片与配方 | `artworks[].key`、`variants`、`recipe_ids`、`reference_recipes[].id` | 核对用户所选配方。蒸水蛋和鸡蛋羹共用图片，不能共用营养。 |
| 菜谱与吃法 | `recipe_id`、`profile_ids`、`nutrition.profile_id`、`nutrition_profiles`、`scope`、`match` | 显示适用条件并确认方案。瘦肉丸汤连汤一份 435 克、只吃固形物一份 165 克，没有默认吃法。 |
| 计量与来源 | `basis`、`per_100g`、`per_serving`、`estimation_level`、`source`、`data_version`、`details` | 确认标准配方、成品重量假设和代理范围。保留来源版本与已选方案，无适用参考时保留未知或另查可靠来源。 |
| 品牌食品 | `foods[].id`、`brand`、`market`、每份标签与毫升数 | 核实地区和规格，明确的 0 与缺失的 `null` 分开处理。缺少份重或密度不推算克数，通用代理须明确接受。 |
| 整餐 | `meal_catalog`、`items`、`slots`、`alternatives`、`variations`、`default_portion` | 按版本刷新缓存，接入替换与份量编辑，使用 [整餐客户端](MEAL_PLANS.md) 或等价逻辑重算。应用自行保存用户选择。 |

## 最终验收与未验证项

- `npm run build`、`npm test`、`npm run check` 全部通过。111 项 Node 测试和 31 项 Vitest 测试通过。
- `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e -- --workers=5` 全部 158 项通过。桌面和 iPhone 13 模拟视口均使用本机 Chrome，覆盖仓库子路径、分类搜索、键盘、深色模式、空态、详情、下载、错误恢复、整份和半份、替换后重算。瘦肉丸汤切到相同的 150 克时，连汤与固形物分别显示约 77.4 和 203.0 kcal，切回各自一份恢复相应份量。
- 在本地 `dist` 生成相对 `c354b1f` 的营养变化摘要，通过 [静态服务器](../scripts/serve.mjs) 挂载 `/recipe-art-catalog/`。运行现有 [发布校验](../scripts/verify-nutrition.mjs) 并开启 `verifyChanges`，首次即通过，核对 563 条记录、7 个代表性营养详情、23 份整餐与变化摘要。
- 未推送、未部署，未执行远端 Actions 或与旧线上数据比较。未修改 Mealora 应用，未验证其真实网络、持久化、用户确认流程及真机 Safari。Vite 提示主 JS 包经代码压缩后为 586.63 kB，超过默认 500 kB 提示线，gzip 后为 190.52 kB。
