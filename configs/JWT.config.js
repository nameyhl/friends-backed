import jwt from "jsonwebtoken";
import Response from "../configs/response.js";

// 生产环境变量若未注入则使用与开发环境一致的默认值，避免签名失败
const SECRET_KEY = process.env.SECRET_KEY || "uE8tC8zT8aK9oS3";
const EXPIRES_IN = process.env.EXPIRES_IN || "1d";

class JWTConfig {
  constructor() {
    this.SECRET_KEY = SECRET_KEY;

    // 在构造函数中绑定 this
    this.verify = this.verify.bind(this);
  }

  /**
   * 生成JWT
   * @param {*} payload JWT负载
   * @returns JWT字符串
   */
  generate(payload) {
    return jwt.sign(payload, this.SECRET_KEY, {
      expiresIn: EXPIRES_IN
    });
  }

  /**
   * 验证JWT（Express中间件）
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @param {*} next 下一个中间件
   */
  verify(req, res, next) {
    try {
      const token = req.headers.authorization?.replace("Bearer ", "");
      if (!token) {
        return new Response(res).unauthorized("未提供token");
      }
      const decoded = jwt.verify(token, this.SECRET_KEY);
      req.user = decoded;
      next();
    } catch (error) {
      return new Response(res).unauthorized("token无效");
    }
  }
}

export default JWTConfig;
