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
      new Response(res).success({
        message: "圈子创建成功",
        circle
      });
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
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
      const circles = await this.circleService.getAllCircles();
      // 成功响应
      new Response(res).success({
        message: "获取所有圈子成功",
        circles
      });
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      new Response(res).error(error.message);
    }
  }
}
export default CircleController;
