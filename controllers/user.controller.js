import UserService from "../services/user.service.js";
import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();

class UserController {
  constructor() {
    this.userService = new UserService();
  }

  /**
   * 把底层错误转成可读提示
   * mysql2 在连接被拒时抛出的 AggregateError 没有 message，直接写日志会是空白
   * @param {*} error 原始错误
   */
  describeError(error) {
    const code = error?.code || "";
    if (["ECONNREFUSED", "PROTOCOL_CONNECTION_LOST", "ETIMEDOUT", "ENOTFOUND"].includes(code)) {
      return `数据库连接失败(${code})，请确认 MySQL 已启动`;
    }
    if (error?.message) return error.message;
    return `请求失败(${code || "unknown"})`;
  }

  /**
   * 用户登录
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async login(req, res) {
    try {
      const user = await this.userService.login(
        req.body.username,
        req.body.password
      );
      new Response(res).success(user);
    } catch (error) {
      // 记录错误日志
      const message = this.describeError(error);
      logger.logError(`登录失败: ${message}${error?.stack ? `\n${error.stack}` : ""}`);
      new Response(res).error(message);
    }
  }

  /**
   * 用户注册
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async register(req, res) {
    try {
      const user = await this.userService.register(req.body);
      new Response(res).success({ user });
    } catch (error) {
      // 记录错误日志
      const message = this.describeError(error);
      logger.logError(`注册失败: ${message}${error?.stack ? `\n${error.stack}` : ""}`);
      new Response(res).error(message);
    }
  }

  /**
   * 获取所有用户
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async getAllUser(req, res) {
    try {
      const users = await this.userService.getAllUser();
      new Response(res).success(users);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  // 上传用户头像
  async uploadAvatar(req, res) {
    try {
      let data = {
        id: req.user.id,
        avatar: req.avatar.replace(process.env.UPLOAD_DIR, "/file")
      };
      // 上传文件到指定目录
      const user = await this.userService.updateUser(data);

      new Response(res).success(user);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
  // 更新用户信息
  async updateUser(req, res) {
    try {
      const user = await this.userService.updateUser(req.body);
      new Response(res).success(user);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
}
export default UserController;
