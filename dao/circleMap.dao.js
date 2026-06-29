import BaseModel from "../models/base.model.js";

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
      await this.create(circleMap);
      return circleMap;
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  /**
   * 获取所有圈子点亮的地图
   * @returns 所有圈子点亮的地图对象
   */
  async getAllCircleMaps() {
    try {
      return await this.findAll();
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  /**
   * 获取圈子点亮的地图
   * @param {*} id 圈图ID
   * @returns 圈图点亮的地图对象
   */
  async findById(id) {
    try {
      return await this.findByParams({ circleId: id });
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }
  /**
   * 删除圈子点亮的地图
   * @param {*} id 圈图ID
   * @returns 删除的圈子点亮的地图对象
   * @throws {Error} 圈图不存在
   */
  async deleteCircleMap(id) {
    try {
      await this.delete(id);
      return null;
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  /**
   * 获取所有解锁的地图ID
   * @returns 所有解锁的地图ID数组
   */
  async getUnlockedCircleMapIds(circleId) {
    try {
      return await this.findByParams({ circleId: circleId, isDelete: 0 });
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }
}
export default CricleMapModel;
