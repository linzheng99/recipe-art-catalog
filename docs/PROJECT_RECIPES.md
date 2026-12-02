# 项目补充菜谱

HowToCook 固定快照继续保存在 `catalog/howtocook.json`，不将项目新增内容写入上游归档。原味燕麦粥、煎蛋及家庭版隆江猪脚饭从独立的 `catalog/project-recipes.json` 合并进入构建，正文位于 `sources/recipes/`。

## 来源与版本

- 稳定标识采用 `catalog-` 前缀，与 `howtocook-` 区分。
- 每篇保存 `origin=project`、版本、分类、来源网址及正文的 Git blob SHA-1；正文改变时更新版本和摘要，并重新审核引用它的营养方案。
- 公开清单的 `reference_recipes[]` 兼容追加 `origin` 和 `version`，网站据此显示“项目整理菜谱”。旧 HowToCook 字段及来源不变。
- Wikibooks 中文改编还要标记 `license: "CC-BY-SA-4.0"`，来源填写固定修订 URL，正文注明原页贡献者、改动及许可。详见 [Wikibooks 导入记录](WIKIBOOKS_COOKBOOK.md)。
- 营养详情的 `recipe_source` 对项目菜谱记录自身版本与摘要，不把 HowToCook 提交号当作它的配方版本。
- 简做熟食可在项目菜谱中添加 `preparation`，取值为 `boiled`、`blanched` 或 `steamed`。公开图片目录将它作为可选字段发布，站内「简做蔬菜」用它筛选素菜，原有 `category` 继续用于分类。鲜果仍使用 `fruit`。

## 插画流程

逐菜调用内置 image_gen，生成真正透明的独立原稿，保存到 `sources/artwork/originals/`。完整提示词及生成状态保存到独立队列；不得覆盖历史提示词或只保留工具缓存。

以本批为例，先制作预览：

```sh
python scripts/food-artwork/review.py --queue sources/prompts/PROJECT_BREAKFAST_20261104.json sheet --limit 2
```

查看完整原稿及审核页中的 44px 预览，明确记录审核人或工具身份、检查项和结论，再登记及压图：

```sh
python scripts/food-artwork/review.py --queue sources/prompts/PROJECT_BREAKFAST_20261104.json publish sources/artwork/reviews/e789efc783c5.json
python scripts/food-artwork/build.py
```

使用 `scripts/food-artwork/requirements.txt` 固定的 Pillow 12.3.0。压图脚本复用旧图，只压缩新增或变更的原稿，生成256px和512px带内容摘要的透明WebP；保留旧摘要文件。原稿及完整审核页被Git忽略，须另行备份。本批明确审核结论也保存在可跟踪的提示词队列中。

## 营养与验收

隆江猪脚饭（家庭版）使用 `catalog-longjiang-pork-rice`，归入主食、难度3星。两份装盘模型为熟米饭500g、去骨慢煮熟猪蹄300g、焯熟小白菜160g，另有60g食用卤汁（酱油30g、白糖10g、水20g）。不计算整锅卤水、骨头或剩余浮油，不含卤蛋、酸菜及肉卷。

熟猪蹄复用已有USDA检索缓存中的FDC 168290，熟白米饭使用FDC 168932，小白菜使用KRDA F1750000009c，均保留原始来源和获取日期。每100g估算为140.803922kcal、蛋白质8.088431g、碳水15.477941g、脂肪4.836176g；整份1020g的热量约1436.2kcal。单人模型为510g、约718.1kcal，料汁比例为明确的家庭情景，非店铺实测。

公开摘要兼容追加可选 `serving_g`，表示所选配方明确给出的单人参考克数；它不是每100g基准，也不表示用户实际吃了该份量。缺少该字段时不自行补0或推定。旧菜谱营养保持不变，完整依据继续按 `details.path` 读取。

本批复用已缓存、已核验的 USDA 熟食来源：清水无盐熟燕麦 FDC 173905、熟煎全蛋 FDC 173423。来源快照不重复请求，营养方案和评估分别维护在 `catalog/nutrition/profiles.json` 与 `assessments.json`，由构建生成公开JSON。

燕麦浓稠度会改变每100g结果；煎蛋条目已含参考烹调脂肪，不另加整份下锅油。它们是限定范围的通用直接参考，不是新增配方的实测数据。Mealora 按新 `recipe_id` 读取方式不变。

```sh
npm run build
npm test
npm run check
npm run test:e2e
```

轻量图片目录以平均每项2120字节为体积预算，新增正常菜品时按数量增长；不以放宽每项预算或删除既有字段规避体积检查。构建不依赖未跟踪原稿、Python或USDA Key，Git中的WebP、正文、来源缓存和目录足以复现网站。

## 通用食品资料与品牌产品

牛肉汉堡、酥脆鸡肉汉堡、鸡块在项目来源中标记 `entry_type=generic_food`，正文解释食品范围与USDA成品参考，不编造品牌家庭配方或烹饪难度。品牌产品独立维护，关联近似插画但营养不共用；它们不计为新增菜谱。维护及接入方式见 [通用与品牌食品](FAST_FOOD.md)。
