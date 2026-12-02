# Wikibooks Cookbook 分批录入

只收录逐篇核对过来源、许可和做法的菜谱，不镜像整个站点。每批固定原始修订号，中文改编保存在 `sources/recipes/`，逐篇链接原页贡献者和 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)；公开清单保留固定链接和许可。许可只针对正文，插画从菜谱文字独立生成，不复用原站图片。

| 批次 | 条目 | 营养口径 |
| --- | --- | --- |
| 001 | [清水煮藜麦](https://en.wikibooks.org/w/index.php?title=Cookbook:Quinoa_(Cooked)&oldid=4513251) | USDA 168917，清水煮熟净重 |
| 001 | [原味烤红薯](https://en.wikibooks.org/w/index.php?title=Cookbook:Baked_Sweet_Potatoes&oldid=4527285) | USDA 168483，带皮烤，称去皮熟薯肉 |
| 001 | [扁豆大麦番茄汤](https://en.wikibooks.org/w/index.php?title=Cookbook:Lentil,_Barley,_and_Tomato_Soup&oldid=4518430) | 家庭配方估算，假设成品 1150 克，非实测 |
| 002 | [香菇赤小豆藜麦饭](https://en.wikibooks.org/w/index.php?title=Cookbook:Quinoa,_Shiitake_Mushrooms_and_Adzuki_Beans&oldid=4610400) | 待确认高汤规格、用盐和成品重量 |
| 002 | [印度绿豆姜黄饭](https://en.wikibooks.org/w/index.php?title=Cookbook:Khichdi_(South_Asian_Rice_and_Lentils)&oldid=4515103) | 待核验去皮绿豆瓣及熟重；不套用整粒带皮绿豆 |
| 003 | [清煮鹰嘴豆](https://en.wikibooks.org/w/index.php?title=Cookbook:Simple_Boiled_Chickpeas&oldid=4515564) | USDA 173757，清水煮熟沥水；不计芹菜和额外调味 |
| 003 | [黎巴嫩扁豆糙米炖饭](https://en.wikibooks.org/w/index.php?title=Cookbook:Lentils_and_Rice_(Mjeddrah)&oldid=4518799) | 2–3 人家庭示例，成品假设 800 克，非实测 |
| 003 | [南印度指粟米薄饼](https://en.wikibooks.org/w/index.php?title=Cookbook:Ragi_Dosa_(South_Indian_Millet_and_Rice_Pancake)&oldid=4526639) | 待核验指粟和去皮裂瓣乌拉德豆成分及熟饼重量 |

三个批次均已在本地构建收录。提示词、固定修订、原稿摘要和审核结论见 `sources/prompts/WIKIBOOKS_COOKBOOK_001.json`、`sources/prompts/WIKIBOOKS_COOKBOOK_002.json` 与 `sources/prompts/WIKIBOOKS_COOKBOOK_003.json`。原稿归档于 `sources/artwork/originals/`，须单独备份。

下一批先与现有条目去重，并确认原文和媒体的独立许可。随后编写带署名的改编、登记来源和正文摘要，逐道生成、审核原稿和 44px 预览。营养只有在成分来源和可食重量口径齐备时才发布；缺项进入评估记录，不用近似菜名直接补值。
