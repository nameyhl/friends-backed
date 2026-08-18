import Response from "../configs/response.js";

/**
 * 圈子ID中间件
 * 从请求头 x-circle-id 中获取圈子ID，并挂载到 req.circleId 上
 * 后续控制器/服务可直接通过 req.circleId 获取当前请求的圈子ID
 */
class CircleIdMiddleware {
  constructor() {
    this.require = this.require.bind(this);
    this.optional = this.optional.bind(this);
  }

  /**
   * 必填：请求头中必须存在 x-circle-id
   */
  require(req, res, next) {
    const circleId = req.headers["x-circle-id"];
    if (!circleId) {
      return new Response(res).error("请求头中缺少 x-circle-id");
    }
    req.circleId = circleId;
    next();
  }

  /**
   * 可选：若请求头中存在 x-circle-id 则挂载，否则置为 null
   */
  optional(req, res, next) {
    req.circleId = req.headers["x-circle-id"] || null;
    next();
  }
}

export default CircleIdMiddleware;
