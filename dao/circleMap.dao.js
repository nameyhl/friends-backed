import BaseModel from "../models/base.model";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();

/**
 * 圈子点亮的地图
 * @param {*} id 地图ID
 * @param {*} circleId 圈子ID
 * @param {*} latitude 纬度
 * @param {*} longitude 经度
 * @param {*} address 地址
 * @param {*} creator 创建者ID
 * @param {*} description 描述
 * @param {*} createdAt 创建时间
 * @param {*} updatedAt 更新时间
 */
class CricleMapModel extends BaseModel {
  constructor() {
    super("circle_map");
  }

  /**
   * 创建圈子点亮的地图
   * @param {*} circleMap 圈子点亮的地图对象
   * @returns 创建的圈子点亮的地图对象
   */
  async createCircleMap(circleMap) {
    try {
      return await this.create(circleMap);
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
      return await this.getAll();
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }
}
export default CricleMapModel;
