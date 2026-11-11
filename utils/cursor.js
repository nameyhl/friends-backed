import BizError from "../configs/errors.js";
import { BIZ } from "../configs/bizCode.js";

/**
 * 编码时间线游标（createdAt + id）
 * @param {string} createdAt 数据库时间字符串（YYYY-MM-DD HH:mm:ss）
 * @param {string} id 记录ID
 * @returns {string} base64url 游标
 */
export function encodeCursor(createdAt, id) {
  if (!createdAt || !id) return "";
  return Buffer.from(`${createdAt}|${id}`, "utf8").toString("base64url");
}

/**
 * 解码时间线游标；非法游标统一抛 40004
 * @param {string} cursor 游标
 * @returns {{createdAt: string, id: string}|null} 解码结果
 */
export function decodeCursor(cursor) {
  if (!cursor) return null;
  try {
    const raw = Buffer.from(String(cursor), "base64url").toString("utf8");
    const index = raw.lastIndexOf("|");
    if (index <= 0) throw new Error("bad cursor");
    const createdAt = raw.slice(0, index);
    const id = raw.slice(index + 1);
    if (!createdAt || !id) throw new Error("bad cursor");
    return { createdAt, id };
  } catch (error) {
    throw new BizError(BIZ.INVALID_CURSOR);
  }
}
