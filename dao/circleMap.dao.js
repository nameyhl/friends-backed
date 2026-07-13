import BaseModel from "../models/base.model.js";
import db from "../configs/db.config.js";
import FileModel from "./file.dao.js";

class CircleMapModel extends BaseModel {
  constructor() {
    super("circle_map");
    this.fileModel = new FileModel();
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
   * 根据地图ID获取单个地图
   * @param {*} mapId 地图ID
   * @returns 地图对象
   */
  async findByMapId(mapId) {
    try {
      const sql = `SELECT * FROM ${this.tableName} WHERE id = ? AND isDelete = 0`;
      return await this.query(sql, [mapId]);
    } catch (error) {
      throw error;
    }
  }

  async deleteByCircleId(circleId, connection = null) {
    const sql = `UPDATE ${this.tableName} SET isDelete = 1 WHERE circleId = ?`;
    return await this.executeSql(sql, [circleId], connection);
  }

  async getMapIdsByCircleId(circleId, connection = null) {
    const sql = `SELECT id FROM ${this.tableName} WHERE circleId = ? AND isDelete = 0`;
    const result = await this.querySql(sql, [circleId], connection);
    return result.map(item => item.id);
  }

  async deleteCircleMap(id) {
    await db.transaction(async (connection) => {
      const sql = `UPDATE ${this.tableName} SET isDelete = 1 WHERE id = ?`;
      await this.executeSql(sql, [id], connection);
      await this.fileModel.deleteByCircleMapId(id, connection);
    });
    return id;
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
export default CircleMapModel;
