# 项目补充菜谱

HowToCook 固定快照继续保存在 `catalog/howtocook.json`，不将项目新增内容写入上游归档。原味燕麦粥与煎蛋从独立的 `catalog/project-recipes.json` 合并进入构建，正文位于 `sources/recipes/`。

## 来源与版本

- 稳定标识采用 `catalog-` 前缀，与 `howtocook-` 区分。
- 每篇保存 `origin=project`、版本、分类、来源网址及正文的 Git blob SHA-1；正文改变时更新版本和摘要，并重新审核引用它的营养方案。
- 公开清单的 `reference_recipes[]` 兼容追加 `origin` 和 `version`，网站据此显示“项目整理菜谱”。旧 HowToCook 字段及来源不变。
- 营养详情的 `recipe_source` 对项目菜谱记录自身版本与摘要，不把 HowToCook 提交号当作它的配方版本。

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

本批复用已缓存、已核验的 USDA 熟食来源：清水无盐熟燕麦 FDC 173905、熟煎全蛋 FDC 173423。来源快照不重复请求，营养方案和评估分别维护在 `catalog/nutrition/profiles.json` 与 `assessments.json`，由构建生成公开JSON。

燕麦浓稠度会改变每100g结果；煎蛋条目已含参考烹调脂肪，不另加整份下锅油。它们是限定范围的通用直接参考，不是新增配方的实测数据。Mealora 按新 `recipe_id` 读取方式不变。

```sh
npm run build
npm test
npm run check
npm run test:e2e
```

轻量图片目录以平均每项2120字节为体积预算，新增正常菜品时按数量增长；不以放宽每项预算或删除既有字段规避体积检查。构建不依赖未跟踪原稿、Python或USDA Key，Git中的WebP、正文、来源缓存和目录足以复现网站。
