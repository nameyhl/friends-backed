import CricleMapModel from "../dao/circleMap.dao.js";
import { v4 as uuidv4 } from "uuid";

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
      circleMap.id = new Date().getTime().toString();
      return await this.circleMapModel.createCircleMap(circleMap);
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
      return await this.circleMapModel.getAllCircleMaps();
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
  async getCircleMapById(id) {
    try {
      return await this.circleMapModel.findById(id);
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
      return await this.circleMapModel.deleteCircleMap(id);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }
}

export default CircleMapService;
