import BaseModel from "../models/base.model.js";

/**
 * 吃什么投票主表数据访问
 */
class FoodVoteDao extends BaseModel {
  constructor() {
    super("food_vote");
  }

  /**
   * 新增投票（varchar 主键，不能用 BaseModel.create 的 insertId 回查）
   * @param {*} data 投票数据
   * @param {*} connection 事务连接
   */
  async createVote(data, connection = null) {
    const { sql, values } = this.createSql(data);
    return await this.executeSql(sql, values, connection);
  }

  /**
   * 查询圈子内投票
   * @param {*} id 投票id
   * @param {*} circleId 圈子id
   */
  async findVote(id, circleId) {
    return await this.getOne({ id, circleId });
  }

  /**
   * 投票列表
   * @param {*} options { circleId, status, offset, limit }
   */
  async listVotes({ circleId, status, offset, limit }) {
    const params = [circleId];
    let statusClause = "";
    if (status) {
      statusClause = " AND status = ?";
      params.push(status);
    }
    const sql = `SELECT * FROM ${this.tableName}
      WHERE circleId = ?${statusClause} AND isDelete = 0
      ORDER BY (status = 'open') DESC, createdAt DESC, id DESC
      LIMIT ${Number(offset)}, ${Number(limit)}`;
    return await this.querySql(sql, params);
  }

  /**
   * 投票总数
   * @param {*} options { circleId, status }
   */
  async countVotes({ circleId, status }) {
    const params = [circleId];
    let statusClause = "";
    if (status) {
      statusClause = " AND status = ?";
      params.push(status);
    }
    const sql = `SELECT COUNT(*) AS total FROM ${this.tableName}
      WHERE circleId = ?${statusClause} AND isDelete = 0`;
    const rows = await this.querySql(sql, params);
    return Number(rows[0]?.total || 0);
  }

  /**
   * 结束投票（幂等：仅 open 状态可结束）
   * @param {*} id 投票id
   * @param {*} circleId 圈子id
   */
  async closeVote(id, circleId) {
    const sql = `UPDATE ${this.tableName}
      SET status = 'closed', closedAt = NOW()
      WHERE id = ? AND circleId = ? AND status = 'open' AND isDelete = 0`;
    const result = await this.executeSql(sql, [id, circleId]);
    return result.affectedRows;
  }

  /**
   * 查询已到期但仍为进行中的投票（列表/详情读取前兜底）
   * @param {*} circleId 圈子id
   */
  async listExpiredVoteIds(circleId) {
    const sql = `SELECT id FROM ${this.tableName}
      WHERE circleId = ? AND status = 'open' AND deadline < NOW() AND isDelete = 0`;
    const rows = await this.querySql(sql, [circleId]);
    return rows.map((item) => item.id);
  }
}

export default FoodVoteDao;
