/**
 * 成员称呼归一化与拼音辅助（M6）
 *
 * 拼音是「锦上添花」能力：项目未安装 pinyin-pro 时自动降级为不参与匹配，
 * 不影响「完全相等 / 昵称 / 前缀 / 编辑距离」这些主规则。
 * 若需要拼音匹配，执行：npm i pinyin-pro
 */

let provider = null;
let tried = false;

/**
 * 惰性探测 pinyin-pro 是否可用（只尝试一次）
 */
export async function ensurePinyin() {
  if (tried) return provider;
  tried = true;
  try {
    const mod = await import("pinyin-pro");
    provider = mod?.pinyin ? mod : mod?.default?.pinyin ? mod.default : null;
  } catch (error) {
    provider = null;
  }
  return provider;
}

/**
 * 取全拼与首字母；不可用时返回空串
 * @param {string} text 中文文本
 */
export async function toPinyin(text) {
  const value = String(text || "").trim();
  if (!value) return { full: "", initials: "" };
  const p = await ensurePinyin();
  if (!p) return { full: "", initials: "" };
  try {
    return {
      full: p.pinyin(value, { toneType: "none", type: "array" }).join(""),
      initials: p.pinyin(value, { pattern: "first", toneType: "none", type: "array" }).join("")
    };
  } catch (error) {
    return { full: "", initials: "" };
  }
}

/**
 * 称呼归一化：全角转半角、去空白、转小写
 * 「小　张」「小张 」「 小张」归一后都是「小张」
 * @param {string} text 原始称呼
 */
export function normalizeName(text) {
  return String(text || "")
    .replace(/[\uFF01-\uFF5E]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

/**
 * 编辑距离（只用于 1 位错别字容错，长度差距过大直接返回大值）
 * @param {string} left 左串
 * @param {string} right 右串
 */
export function editDistance(left, right) {
  const a = String(left || "");
  const b = String(right || "");
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 9;
  const prev = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let last = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = prev[j];
      prev[j] = Math.min(
        prev[j] + 1,
        prev[j - 1] + 1,
        last + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      last = temp;
    }
  }
  return prev[b.length];
}

export default { ensurePinyin, toPinyin, normalizeName, editDistance };
