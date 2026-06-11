import CircleModel from "../dao/circle.dao.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();
/**
 * 圈子服务层
 */
class CircleService {
  constructor() {
    this.circleModel = new CircleModel();
  }

  /**
   * 创建圈子
   * @param {*} circle 圈子对象
   * @returns 创建的圈子对象
   */
  async createCircle(circle) {
    try {
      return await this.circleModel.createCircle(circle);
    } catch (error) {
      // 记录错误日志
      logger.error("创建圈子失败: " + error.message);
      throw error;
    }
  }
  /**
   * 获取所有圈子
   * @returns 圈子数组
   */
  async getAllCircles() {
    try {
      return await this.circleModel.getAllCircles();
    } catch (error) {
      // 记录错误日志
      logger.error("获取所有圈子失败: " + error.message);
      throw error;
    }
  }
}

export default CircleService;
