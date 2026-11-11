import { BIZ, HTTP_OF, DEFAULT_MESSAGE } from "./bizCode.js";

class Response {
  constructor(res) {
    this.res = res;
  }

  /**
   * 成功响应
   * @param {*} data 成功数据
   */
  success(data = null) {
    this.res.json({
      code: 200,
      message: "成功",
      data
    });
  }

  /**
   * 失败响应
   * @param {*} message 错误信息
   */
  error(message) {
    this.res.status(500).json({
      code: 500,
      message: message || "服务器错误",
      data: null
    });
  }

  /**
   * 未授权响应
   * @param {*} message 未授权信息
   */
  unauthorized(message) {
    this.res.status(401).json({
      code: 401,
      message: message || "未授权",
      data: null
    });
  }
  /**
   * 业务失败响应（HTTP 状态码与 body.code 严格一致）
   * @param {*} bizCode 业务码（BIZ.*）
   * @param {*} message 提示语
   * @param {*} data 附加数据
   */
  fail(bizCode, message, data = null) {
    const status = HTTP_OF[bizCode] || 500;
    const body = {
      code: bizCode,
      message: message || DEFAULT_MESSAGE[bizCode] || "请求失败",
      data
    };
    const requestId = this.res.locals?.requestId;
    if (requestId) body.requestId = requestId;
    return this.res.status(status).json(body);
  }

  /**
   * 未找到响应
   * @param {*} message 未找到信息
   */
  notFound(message) {
    return this.fail(BIZ.NOT_FOUND, message);
  }
}

export default Response;
