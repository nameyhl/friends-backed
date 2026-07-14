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
   * 未找到响应
   * @param {*} message 未找到信息
   */
  notFound(message) {
    this.res.status(200).json({
      code: 404,
      message: message || "未找到",
      data: null
    });
  }
}

export default Response;
