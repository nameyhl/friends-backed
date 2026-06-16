import BaseModel from "../models/base.model.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();

/**
 * 圈子数据访问层
 * 数据库字段
 * @param {*} id 圈子ID
 * @param {*} name 圈子名称
 * @param {*} description 圈子描述
 * @param {*} creator 创建者ID
 * @param {*} createdAt 创建时间
 * @param {*} updatedAt 更新时间
 */

class CircleModel extends BaseModel {
  constructor() {
    super("circle");
  }

  /**
   * 创建圈子
   * @param {*} circle 圈子对象
   * @returns 创建的圈子对象
   */
  async createCircle(circle) {
    try {
      return await this.create(circle);
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }

  /**
   * 获取所有圈子
   * @returns 所有圈子对象
   */
  async getAllCircles(req) {
    try {
      const circles = await this.queryViewPaginate("circle_user_view", {
        page: req.query.page,
        size: req.query.size
      });
      const count = await this.getCount();

      return {
        circles,
        total: count[0].total
      };
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }

  /**
   * 删除圈子
   * @param {*} id 圈子ID
   * @returns 删除的圈子对象
   */
  async deleteCircle(id) {
    try {
      // 检查圈子是否存在且未被删除
      const circle = await this.findById(id);
      if (!circle) {
        throw new Error("圈子已被删除");
      }
      // 更新圈子状态为已删除
      const result = await this.delete(id);
      if (result.affectedRows > 0) {
        return await this.findById(id);
      }
      throw new Error("删除失败");
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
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
      return await this.queryView("user_circle_view", {
        userId
      });
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }
}

export default CircleModel;
