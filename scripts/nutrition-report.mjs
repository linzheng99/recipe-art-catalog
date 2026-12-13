export function nutritionReport(index) {
  const { coverage, recipes: rows } = index;
  const labels = {
    direct_reference: "可用直接参考",
    recipe_estimate: "可用配方估算",
    candidate_pending: "候选待核验",
    missing_evidence: "缺少依据",
    no_match: "无合理匹配",
    request_failed: "请求待重试",
    not_assessed: "尚未评估",
  };
  const batches = Map.groupBy(
    rows.filter((r) => r.batch_id),
    (r) => r.batch_id,
  );
  return [
    "# 营养参考覆盖报告",
    "",
    `规则版本：${index.rules_version}。共${coverage.total}篇，已建立状态或候选任务${coverage.total - coverage.not_assessed}篇，其中${coverage.direct_reference + coverage.recipe_estimate}篇有可用营养方案。候选不等于审核通过；可用方案仍须核对适用范围。`,
    "",
    ...Object.entries(labels).map(
      ([key, label]) => `- ${label}：${coverage[key]}篇`,
    ),
    `- 其中同类食物代理粗估：${rows.filter((row) => row.nutrition.estimation_level === "food_group_proxy").length}篇（已计入配方估算，非新增菜谱或原食材精确匹配）`,
    "",
    "## 额外营养素",
    "",
    ...Object.entries(index.additional_nutrient_coverage).map(
      ([key, count]) => `- ${key}：${count}篇有可用值，其他保留null。`,
    ),
    "",
    "额外营养素沿用各方案的食材来源、可食重量和成品重量；热加工未做保留率校正。添加糖只取来源明确提供的数值。",
    "",
    "| 批次 | 菜谱数 | 有可用方案 | 待核验或补充 |",
    "| --- | --- | --- | --- |",
    ...[...batches.keys()].sort().map((batch) => {
      const members = batches.get(batch);
      const ready = members.filter((row) => row.profile_ids.length > 0).length;
      return `| ${batch} | ${members.length} | ${ready} | ${members.length - ready} |`;
    }),
    "",
    "no_match只表示本轮核验候选无合理对应，不代表整个USDA数据库没有数据。缺少依据条目已写明具体缺项，不把家庭份成品重量未实测一律作为阻塞。",
    "",
    "| 菜谱 | 状态 | 说明 | 下一步 |",
    "| --- | --- | --- | --- |",
    ...rows
      .filter((row) => row.status !== "not_assessed")
      .map(
        (row) =>
          `| ${row.name} (${row.recipe_id}) | ${labels[row.status]} | ${row.reasons.join("；").replaceAll("|", " / ")} | ${(row.next_action ?? "按独立营养匹配条件使用").replaceAll("|", " / ")} |`,
      ),
    "",
    `完整${coverage.total}篇逐篇状态见 public/nutrition/index.json；未评估条目不计作已完成。`,
    "",
  ].join("\n");
}

export function foodReport(foodCatalog) {
  return [
    "## 通用与品牌食品（独立食品条目）",
    "",
    `另收录${foodCatalog.coverage.total}个食品条目：${foodCatalog.coverage.generic_reference}个通用参考、${foodCatalog.coverage.generic_proxy_only}个仅提供可选粗估的通用食品、${foodCatalog.coverage.official_label}个品牌官方每份参考、${foodCatalog.coverage.official_data_unavailable}个品牌官方数据待补充。部分关联上方已有食品，不重复计为新增菜谱。`,
    "",
    "| 食品 | 状态 | 基准与限制 |",
    "| --- | --- | --- |",
    ...foodCatalog.foods.map((food) => {
      const status =
        food.nutrition.method === "official_label"
          ? "官方每份参考"
          : food.nutrition.status === "reference"
            ? "USDA通用参考"
            : food.kind === "branded_food"
              ? "官方待补充"
              : "直接参考待补充";
      const fallback = food.fallback ? "；可选通用粗估" : "";
      return `| ${food.name} (${food.id}) | ${status}${fallback} | ${food.nutrition.scope.replaceAll("|", " / ")} |`;
    }),
    "",
    "详见 nutrition/index-lite.json 的 foods 数组。未知份重不生成每100g；同类食品代理仅在显式接受后使用，不能因图片相似自动套用。",
    "",
  ].join("\n");
}
