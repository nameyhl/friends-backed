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

  // 获取通过circleMapId获取点亮商铺
  async getLightStoreByCircleMapId(data) {
    try {
      return await this.queryViewPaginate("light_info_view", data);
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
}

export default LightStoreDao;
