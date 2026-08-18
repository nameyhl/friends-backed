import CircleService from "../services/circle.service.js";
import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();

/**
 * 圈子控制器
 */
class CircleController {
  constructor() {
    this.circleService = new CircleService();
  }
  /**
   * 创建圈子
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 创建的圈子对象
   */
  async createCircle(req, res) {
    try {
      const circle = await this.circleService.createCircle(req.body);
      // 成功响应
      new Response(res).success(null);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 获取所有圈子
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 圈子数组
   */
  async getAllCircles(req, res) {
    try {
      const circles = await this.circleService.getAllCircles(req);
      // 成功响应
      new Response(res).success(circles);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 删除圈子
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 删除的圈子对象
   */
  async deleteCircle(req, res) {
    try {
      await this.circleService.deleteCircle(req.params.id);
      // 成功响应
      new Response(res).success(null);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
  /**
   * 通过userId获取用户创建的圈子
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 用户创建的圈子数组
   */
  async getCirclesByUserId(req, res) {
    try {
      const circles = await this.circleService.getCirclesByUserId(
        req.params.userId
      );
      // 成功响应
      new Response(res).success(circles);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
  /**
   * 通过circleId获取圈子下所有的用户
   * @param {*} req 请求对象（圈子ID从请求头 x-circle-id 获取，挂载到 req.circleId）
   * @param {*} res 响应对象
   * @returns 圈子下所有的用户数组
   */
  async getBindUserList(req, res) {
    try {
      const users = await this.circleService.getBindUserList(req.circleId);
      // 成功响应
      new Response(res).success(users);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
}
export default CircleController;
