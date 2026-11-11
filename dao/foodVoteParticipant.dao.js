import BaseModel from "../models/base.model.js";

/**
 * 约饭投票参与人数据访问
 */
class FoodVoteParticipantDao extends BaseModel {
  constructor() {
    super("food_vote_participant");
  }

  /**
   * 新增参与人
   * @param {*} data 参与人数据
   * @param {*} connection 事务连接
   */
  async createParticipant(data, connection = null) {
    const { sql, values } = this.createSql(data);
    return await this.executeSql(sql, values, connection);
  }

  /**
   * 查询单个投票的参与人（带用户昵称）
   * @param {string} voteId 投票id
   */
  async listByVoteId(voteId) {
    const sql = `
      SELECT p.voteId, p.userId, u.nickname, u.username
      FROM ${this.tableName} p
      LEFT JOIN user u ON u.id = p.userId
      WHERE p.voteId = ? AND p.isDelete = 0
      ORDER BY p.createdAt ASC, p.id ASC
    `;
    return await this.querySql(sql, [voteId]);
  }

  /**
   * 批量查询多个投票的参与人
   * @param {Array<string>} voteIds 投票id集合
   */
  async listByVoteIds(voteIds) {
    if (!Array.isArray(voteIds) || voteIds.length === 0) return [];
    const placeholders = voteIds.map(() => "?").join(",");
    const sql = `
      SELECT p.voteId, p.userId, u.nickname, u.username
      FROM ${this.tableName} p
      LEFT JOIN user u ON u.id = p.userId
      WHERE p.voteId IN (${placeholders}) AND p.isDelete = 0
      ORDER BY p.createdAt ASC, p.id ASC
    `;
    return await this.querySql(sql, voteIds);
  }
}

export default FoodVoteParticipantDao;
