// 多次检索、多个吃法用 Map.groupBy 保留输入顺序。仅对一对一映射使用此索引。
export function uniqueIndex(rows, keyOf, label) {
  const index = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    if (!key || index.has(key)) throw new Error(`${label}缺失或重复 ${key}`);
    index.set(key, row);
  }
  return index;
}
