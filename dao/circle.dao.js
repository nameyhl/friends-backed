import BaseModel from "../models/base.model.js";
import LoggerConfig from "../configs/logger.config.js";
import db from "../configs/db.config.js";
import CircleMapModel from "./circleMap.dao.js";
import FileModel from "./file.dao.js";
import BindUserModel from "./bindUser.dao.js";
const logger = new LoggerConfig();

class CircleModel extends BaseModel {
  constructor() {
    super("circle");
    this.circleMapModel = new CircleMapModel();
    this.fileModel = new FileModel();
    this.bindUserModel = new BindUserModel();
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

  async deleteCircle(id) {
    let mapIds = [];

    await this.transaction(async connection => {
      await this.bindUserModel.unBindByCircleId(id, connection);

      mapIds = await this.circleMapModel.getMapIdsByCircleId(id, connection);

      for (const mapId of mapIds) {
        await this.fileModel.deleteByCircleMapId(mapId, connection);
      }

      await this.circleMapModel.deleteByCircleId(id, connection);

      const sqlCheck = `SELECT * FROM ${this.tableName} WHERE id = ? AND isDelete = 0`;
      const circle = await this.querySql(sqlCheck, [id], connection);
      if (!circle || circle.length === 0) {
        throw new Error("圈子已被删除");
      }

      const sqlDelete = `UPDATE ${this.tableName} SET isDelete = 1 WHERE id = ?`;
      const result = await this.executeSql(sqlDelete, [id], connection);
      if (result.affectedRows === 0) {
        throw new Error("删除失败");
      }
    });

    return mapIds;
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

  /**
   * 通过circleId获取圈子下所有的用户
   * @param {*} circleId 圈子ID
   * @returns 圈子下所有的用户数组
   */
  async getBindUserList(circleId) {
    try {
      return await this.queryView("user_circle_view", {
        circleId
      });
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }
}

export default CircleModel;
