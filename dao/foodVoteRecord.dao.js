import BaseModel from "../models/base.model.js";

/**
 * 吃什么投票记录数据访问（一人一票，改票幂等）
 */
class FoodVoteRecordDao extends BaseModel {
  constructor() {
    super("food_vote_record");
  }

  /**
   * 投票/改票：唯一键冲突时覆盖选项并复活记录
   * @param {*} record { id, voteId, optionId, userId }
   * @param {*} connection 事务连接
   */
  async upsertRecord(record, connection = null) {
    const now = record.updatedAt;
    const sql = `INSERT INTO ${this.tableName}
      (id, voteId, optionId, userId, createdAt, updatedAt, isDelete)
      VALUES (?, ?, ?, ?, ?, ?, 0)
      ON DUPLICATE KEY UPDATE optionId = VALUES(optionId), isDelete = 0, updatedAt = VALUES(updatedAt)`;
    return await this.executeSql(
      sql,
      [record.id, record.voteId, record.optionId, record.userId, now, now],
      connection
    );
  }

  /**
   * 查询某人在投票中的选择
   * @param {*} voteId 投票id
   * @param {*} userId 用户id
   */
  async findMyRecord(voteId, userId) {
    return await this.getOne({ voteId, userId });
  }

  /**
   * 各选项票数
   * @param {*} voteId 投票id
   */
  async countByOption(voteId) {
    const sql = `SELECT optionId, COUNT(*) AS voteCount FROM ${this.tableName}
      WHERE voteId = ? AND isDelete = 0
      GROUP BY optionId`;
    return await this.querySql(sql, [voteId]);
  }

  /**
   * 批量统计投票总票数
   * @param {*} voteIds 投票id数组
   */
  async countByVoteIds(voteIds) {
    if (!voteIds.length) return [];
    const placeholders = voteIds.map(() => "?").join(",");
    const sql = `SELECT voteId, COUNT(*) AS total FROM ${this.tableName}
      WHERE voteId IN (${placeholders}) AND isDelete = 0
      GROUP BY voteId`;
    return await this.querySql(sql, voteIds);
  }

  /**
   * 批量查询我的投票选择
   * @param {*} voteIds 投票id数组
   * @param {*} userId 用户id
   */
  async listMyRecords(voteIds, userId) {
    if (!voteIds.length) return [];
    const placeholders = voteIds.map(() => "?").join(",");
    const sql = `SELECT voteId, optionId FROM ${this.tableName}
      WHERE voteId IN (${placeholders}) AND userId = ? AND isDelete = 0`;
    return await this.querySql(sql, [...voteIds, userId]);
  }
}

export default FoodVoteRecordDao;
