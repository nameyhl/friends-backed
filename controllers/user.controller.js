import UserService from "../services/user.service.js";
import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();

class UserController {
  constructor() {
    this.userService = new UserService();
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
      new Response(res).success({ user });
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 用户注册
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async register(req, res) {
    try {
      console.log(req.body);
      const user = await this.userService.register(req.body);
      new Response(res).success({ user });
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      new Response(res).error(error.message);
    }
  }
}
export default UserController;
