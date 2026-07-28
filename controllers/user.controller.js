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
      new Response(res).success(user);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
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
      const user = await this.userService.register(req.body);
      new Response(res).success({ user });
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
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
      console.log(req.avatar);
      console.log(req.user);
      
      let data = {
        id: req.user.id,
        avatar: req.avatar.replace(process.env.UPLOAD_DIR, "/file"),
      }
      // 上传文件到指定目录
      const user = await this.userService.updateUser(
        data,
      );
      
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
