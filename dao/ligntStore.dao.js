import BaseModel from "../models/base.model.js";

/**
 * 用于处理点亮商铺相关的数据库操作
 * @class
 * @function LightStoreDao
 * @description 用于处理点亮商铺相关的数据库操作
 * @param {*} lightStore 点亮商铺对象
 * @param {string} tableName - 数据库表名
 * @param {*} id 点亮商铺ID
 * @param {*} createdAt 创建时间
 * @param {*} updatedAt 更新时间
 * @param {*} storeId 商铺ID
 * @param {*} creator 创建人
 * @param {*} circleMapId 地图ID
 * @param {*} storeName 商铺名称
 * @param {*} type 兴趣点（用于tips）
 * @param {*} address 商铺地址
 * @param {*} location 商铺位置信息
 * @param {*} rating 商铺评分
 * @param {*} firstPhoto 商铺第一张照片
 * @param {*} description 推荐描述
 * @param {*} recommendIndex 推荐指数
 */

class LightStoreDao extends BaseModel {
  constructor() {
    super("light_store");
  }

  // 点亮商铺事务
  async createTransaction(callback) {
    return await this.transaction(callback);
  }

  // 新增点亮商铺
  async createStore(lightStore, connection = null) {
    try {
      if (connection) {
        let { sql, values } = this.createSql(lightStore);
        return await this.executeSql(sql, values, connection);
      }
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  // 按城市 + 坐标查找已点亮店铺（约饭投票复用高德 POI，避免重复写入）
  async findStoreByMapAndLocation(circleMapId, location, connection = null) {
    const sql = `SELECT * FROM ${this.tableName}
      WHERE circleMapId = ? AND location = ? AND isDelete = 0
      LIMIT 1`;
    const rows = await this.querySql(sql, [circleMapId, location], connection);
    return rows[0] || null;
  }

  // 查询圈子内最近点亮的商铺（供 AI 只读上下文使用）
  async getRecentStoresByCircleId(circleId, limit = 10) {
    const sql = `SELECT s.id, s.name, s.address, s.tags, s.comment, s.circleMapId, s.createdAt
      FROM ${this.tableName} s
      JOIN circle_map m ON m.id = s.circleMapId
      WHERE m.circleId = ? AND s.isDelete = 0 AND m.isDelete = 0 AND s.status = 'collected'
      ORDER BY s.createdAt DESC, s.id DESC
      LIMIT ${Number(limit)}`;
    return await this.querySql(sql, [circleId]);
  }

  // 获取通过circleMapId获取点亮商铺（仅返回已收藏，不含投票待定店铺）
  async getLightStoreByCircleMapId(data) {
    try {
      return await this.queryViewPaginate("light_info_view", {
        ...data,
        status: "collected",
      });
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  // 获取通过storeId获取点亮商铺
  async getLightStoreById(storeId) {
    try {
      return await this.queryView("light_info_view", { id: storeId });
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  // 投票结束后将胜出店铺转入收藏
  async markCollected(storeIds, connection = null) {
    if (!storeIds?.length) return 0;
    const placeholders = storeIds.map(() => "?").join(", ");
    const sql = `UPDATE ${this.tableName}
      SET status = 'collected', updatedAt = NOW()
      WHERE id IN (${placeholders}) AND isDelete = 0 AND status <> 'collected'`;
    const result = await this.executeSql(sql, storeIds, connection);
    return result.affectedRows;
  }
}

export default LightStoreDao;
