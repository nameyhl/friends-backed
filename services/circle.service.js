import CircleModel from "../dao/circle.dao.js";
import { v4 as uuidv4 } from "uuid";
import { formatTime } from "../utils/index.js";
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
      circle.id = uuidv4();
      circle.createdAt = formatTime(new Date());
      circle.updatedAt = formatTime(new Date());

      return await this.circleModel.createCircle(circle);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }
  /**
   * 获取所有圈子
   * @returns 圈子数组
   */
  async getAllCircles(req) {
    try {
      return await this.circleModel.getAllCircles(req);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  // 删除圈子
  async deleteCircle(id) {
    try {
      return await this.circleModel.deleteCircle(id);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  /**
   * 通过userId获取用户创建的圈子
   * @param {*} userId 用户ID
   * @returns 用户创建的圈子数组
   */
  async getCirclesByUserId(userId) {
    try {
      return await this.circleModel.getCirclesByUserId(userId);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }
}

export default CircleService;
