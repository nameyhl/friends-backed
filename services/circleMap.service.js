import CricleMapModel from "../dao/circleMap.dao.js";
import logger from "../configs/logger.config.js";

/**
 * 圈子点亮的地图服务
 */
class CircleMapService {
  constructor() {
    this.circleMapModel = new CricleMapModel();
  }

  /**
   * 创建圈子点亮的地图
   * @param {*} circleMap 圈子点亮的地图对象
   * @returns 创建的圈子点亮的地图对象
   */
  async createCircleMap(circleMap) {
    try {
      return await this.circleMapModel.createCircleMap(circleMap);
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }

  /**
   * 获取所有圈子点亮的地图
   * @returns 所有圈子点亮的地图对象
   */
  async getAllCircleMaps() {
    try {
      return await this.circleMapModel.getAllCircleMaps();
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }
}

export default CircleMapService;
