import { BIZ, DEFAULT_MESSAGE } from "./bizCode.js";

/**
 * 业务异常：由 service 层抛出，error.middleware 统一转 fail() 响应
 */
export class BizError extends Error {
  /**
   * @param {number} bizCode 业务码（BIZ.*）
   * @param {string} message 提示语，缺省取业务码默认提示
   * @param {*} data 附加数据
   */
  constructor(bizCode, message, data = null) {
    super(message || DEFAULT_MESSAGE[bizCode] || "请求失败");
    this.name = "BizError";
    this.bizCode = bizCode;
    this.data = data;
  }
}

/**
 * 判断是否为业务异常
 * @param {*} error 待判断对象
 */
export function isBizError(error) {
  return error instanceof BizError;
}

export { BIZ };
export default BizError;
