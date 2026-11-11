import { Converter } from "opencc-js/cn2t";

let converter: ReturnType<typeof Converter> | undefined;
const cache = new Map<string, string>();
const terminology: ReadonlyArray<readonly [string, string]> = [
  ["服務器", "伺服器"], ["聯機", "連線"], ["鼠標", "滑鼠"],
  ["文件", "檔案"], ["網絡", "網路"], ["字符", "字元"],
  ["回覆", "回復"], ["默認", "預設"], ["存儲", "儲存"]
];

export function traditionalChinese(text: string): string {
  if (!/\p{Script=Han}/u.test(text)) return text;
  const cached = cache.get(text);
  if (cached !== undefined) return cached;
  converter ??= Converter({ from: "cn", to: "tw" });
  const result = terminology.reduce((value, [from, to]) => value.replaceAll(from, to), converter(text));
  // Dynamic encyclopedia levels must not grow the cache without a bound.
  if (cache.size >= 2048) cache.delete(cache.keys().next().value!);
  cache.set(text, result);
  return result;
}
