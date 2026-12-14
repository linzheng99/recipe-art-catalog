// Mealora 的限制按单个未压缩的 UTF-8 文档计算，不累计同次请求的多个入口。
export const catalogByteLimit = 8 * 1024 * 1024;

export function checkDocumentBytes(file, bytes) {
  if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > catalogByteLimit)
    throw new Error(
      `目录文件大小无效 ${file}，实际 ${bytes} B，每份上限 ${catalogByteLimit} B`,
    );
  return bytes;
}
