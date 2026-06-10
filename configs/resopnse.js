class Response {
  constructor(res) {
    this.res = res;
  }

  // 成功响应
  success(data) {
    this.res.json({
      code: 200,
      message: '成功',
      data
    });
  }

  // 失败响应
  error(message) {
    this.res.status(500).json({
      code: 500,
      message: message || '服务器错误',
      data: null
    });
  }
}

export default Response;