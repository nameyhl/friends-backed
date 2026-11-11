import BaseModel from "../models/base.model.js";

/**
 * 吃什么投票选项数据访问
 */
class FoodVoteOptionDao extends BaseModel {
  constructor() {
    super("food_vote_option");
  }

  /**
   * 新增选项
   * @param {*} data 选项数据
   * @param {*} connection 事务连接
   */
  async createOption(data, connection = null) {
    const { sql, values } = this.createSql(data);
    return await this.executeSql(sql, values, connection);
  }

  /**
   * 查询投票选项（带店铺坐标，供 D4-2 转活动回填）
   * @param {*} voteId 投票id
   */
  async listByVoteId(voteId) {
    const sql = `SELECT o.*, ls.location AS storeLocation, ls.circleMapId AS storeCircleMapId
      FROM ${this.tableName} o
      LEFT JOIN light_store ls ON ls.id = o.storeId AND ls.isDelete = 0
      WHERE o.voteId = ? AND o.isDelete = 0
      ORDER BY o.sortNo ASC, o.createdAt ASC`;
    return await this.querySql(sql, [voteId]);
  }

  /**
   * 查询单个选项
   * @param {*} id 选项id
   * @param {*} voteId 投票id
   */
  async findOption(id, voteId) {
    return await this.getOne({ id, voteId });
  }

  /**
   * 校验店铺属于当前圈子（通过 circle_map 归属过滤）
   * @param {*} storeIds 店铺id数组
   * @param {*} circleId 圈子id
   */
  async listStoresInCircle(storeIds, circleId) {
    if (!storeIds.length) return [];
    const placeholders = storeIds.map(() => "?").join(",");
    const sql = `SELECT ls.id, ls.name, ls.address, ls.location, cm.circleId, ls.circleMapId
      FROM light_store ls
      JOIN circle_map cm ON cm.id = ls.circleMapId AND cm.isDelete = 0
      WHERE ls.id IN (${placeholders}) AND cm.circleId = ? AND ls.isDelete = 0`;
    return await this.querySql(sql, [...storeIds, circleId]);
  }
}

export default FoodVoteOptionDao;
