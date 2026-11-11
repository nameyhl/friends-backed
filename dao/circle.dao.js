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
   * 解析用户在指定圈子的角色
   * 圈主以 circle.creator 为准（R13），管理员/成员读 user_circle.role
   * @param {*} circleId 圈子ID
   * @param {*} userId 用户ID
   * @returns { role, isMember } 圈子不存在返回 null
   */
  async getCircleRole(circleId, userId) {
    const sql = `SELECT c.id, c.creator, uc.role AS memberRole
      FROM circle c
      LEFT JOIN user_circle uc
        ON uc.circleId = c.id AND uc.userId = ? AND uc.isDelete = 0
      WHERE c.id = ? AND c.isDelete = 0`;
    const rows = await this.querySql(sql, [userId, circleId]);
    if (!rows.length) return null;

    const row = rows[0];
    if (row.creator === userId) {
      return { circleId, role: "owner", isMember: true };
    }
    if (!row.memberRole) {
      return { circleId, role: null, isMember: false };
    }
    return {
      circleId,
      role: row.memberRole === "admin" ? "admin" : "member",
      isMember: true
    };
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
