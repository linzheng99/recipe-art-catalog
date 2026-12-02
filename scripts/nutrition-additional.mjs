// 保持原四项宏量字段稳定，其他营养素独立发布，缺项逐项传播。
export const additionalFields = {
  total_sugars_g: [[1063, 2000], "g"],
  added_sugars_g: [[1235], "g"],
  fiber_g: [[1079], "g"],
  sodium_mg: [[1093], "mg"],
  saturated_fat_g: [[1258], "g"],
};
export const ADDITIONAL_RULES_VERSION = "additional-nutrients-1.0.0";
export const emptyAdditional = () =>
  Object.fromEntries(Object.keys(additionalFields).map((key) => [key, null]));

export function readAdditional(snapshot) {
  const values = emptyAdditional();
  const evidence = {};
  const rows = snapshot.response.foodNutrients;
  if (snapshot.provider === "mext") {
    const {
      header_cells: headers,
      header_units: units,
      cells,
    } = snapshot.response;
    for (const [key, column, identifier, unitColumn, unit] of [
      ["fiber_g", "S", "FIB-", "M", "g"],
      ["sodium_mg", "X", "NA", "X", "mg"],
    ]) {
      if (
        headers[column] !== identifier ||
        !units[unitColumn]?.includes(` ${unit} `)
      )
        throw new Error("MEXT额外营养素列或单位变化");
      const raw = String(cells[column] ?? "").trim();
      if (["", "-", "Tr", "(Tr)"].includes(raw)) continue;
      const value = Number(raw.replace(/^\((.+)\)$/, "$1"));
      if (!Number.isFinite(value) || value < 0)
        throw new Error("MEXT额外营养素数值错误");
      values[key] = value;
      evidence[key] = { column, unit, raw_value: raw, amount_per_100g: value };
    }
  }
  if (!Array.isArray(rows)) return { per_100g: values, evidence };
  for (const [key, [ids, unit]] of Object.entries(additionalFields)) {
    for (const id of ids) {
      const matches = rows
        .filter((row) => (row.nutrient?.id ?? row.nutrientId) === id)
        .map((row) => ({
          value: row.amount ?? row.value,
          unit: row.nutrient?.unitName ?? row.unitName,
        }))
        .filter((row) => row.value != null);
      if (!matches.length) continue;
      if (
        !matches.every(
          (row) =>
            Number.isFinite(row.value) &&
            row.value >= 0 &&
            row.value <= (unit === "g" ? 100 : 100000) &&
            row.unit?.toLowerCase() === unit &&
            row.value === matches[0].value,
        )
      )
        throw new Error(`额外营养素数值、单位或重复记录错误 ${key}`);
      values[key] = matches[0].value;
      evidence[key] = { nutrient_id: id, unit, amount_per_100g: values[key] };
      break;
    }
  }
  return { per_100g: values, evidence };
}

export function additionalForProfile(records, calculation) {
  const direct = records[0].additional_nutrients?.per_100g ?? emptyAdditional();
  const total = calculation
    ? Object.fromEntries(
        Object.keys(additionalFields).map((key) => [
          key,
          records.some(
            (record) => record.additional_nutrients?.per_100g[key] == null,
          )
            ? null
            : records.reduce(
                (sum, record, i) =>
                  sum +
                  (record.additional_nutrients.per_100g[key] *
                    calculation.ingredients[i].edible_g) /
                    100,
                0,
              ),
        ]),
      )
    : null;
  const rounded = (value) => {
    if (value === null) return null;
    if (!Number.isFinite(value) || value < 0)
      throw new Error("额外营养素计算溢出");
    return Number(value.toFixed(6));
  };
  return {
    rules_version: ADDITIONAL_RULES_VERSION,
    per_100g: Object.fromEntries(
      Object.keys(additionalFields).map((key) => [
        key,
        rounded(
          calculation
            ? total[key] === null || !calculation.final_edible_g
              ? null
              : (total[key] * 100) / calculation.final_edible_g
            : direct[key],
        ),
      ]),
    ),
    recipe_total:
      total &&
      Object.fromEntries(
        Object.entries(total).map(([key, value]) => [key, rounded(value)]),
      ),
    retention_correction: calculation ? "not_applied" : "source_food",
  };
}
