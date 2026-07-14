import BaseModel from "../models/base.model.js";

class LightStoreDao extends BaseModel {
  constructor() {
    super("user_store_rating");
  }

  // 创建用户对店铺的评分
  async createRating(userInfo, connection = null) {
    try {
      if (connection) {
        console.log(userInfo);
        let { sql, values } = this.createSql(userInfo);
        console.log(sql, values);

        await this.executeSql(sql, values, connection);
      }
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }
}

export default LightStoreDao;
