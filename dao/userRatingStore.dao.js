import BaseModel from "../models/base.model.js";

class LightStoreDao extends BaseModel {
  constructor() {
    super("user_store_rating");
  }

  // 创建用户对店铺的评分
  async createRating(userInfo, connection = null) {
    try {
      if (connection) {
        let { sql, values } = this.createSql(userInfo);
        await this.executeSql(sql, values, connection);
      }
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  /**
   * 查询所有的用户对店铺的评分
   * @returns 查询结果
   */
  async getRecommendIndex(storeId) {
    return await this.queryView("user_rating_view", { storeId });
  }

  async updateRating(data) {
    let { storeId, rating, userId } = data;
    let sql = `update ${this.tableName} set rating = ? where storeId = ? and userId = ? and isDelete = 0 `;
    await this.executeSql(sql, [rating, storeId, userId]);
  }
}

export default LightStoreDao;
