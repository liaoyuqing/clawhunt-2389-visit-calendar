/**
 * 统一字数口径：按 Unicode 码点计数，emoji 与扩展区汉字都算 1 个字。
 * 校验与计数展示共用本函数，避免 .length（UTF-16 码元）把 emoji 算成 2 字。
 */
export function countChars(text: string): number {
  return Array.from(text).length;
}
