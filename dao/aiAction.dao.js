import BaseModel from "../models/base.model.js";

/**
 * AI 待确认操作数据访问（D5-1）
 * 主键为服务端签发的 varchar，不能用 BaseModel.create 的 insertId 回查
 */
class AiActionDao extends BaseModel {
  constructor() {
    super("ai_action");
  }

  /**
   * 新增待确认操作
   * @param {*} action 操作数据（payload 允许传对象或 JSON 字符串）
   */
  async createAction(action) {
    const data = {
      ...action,
      payload:
        typeof action.payload === "string"
          ? action.payload
          : JSON.stringify(action.payload)
    };
    const { sql, values } = this.createSql(data);
    return await this.executeSql(sql, values);
  }

  /**
   * 查询本人发起的操作
   * @param {*} id 操作 id
   * @param {*} userId 发起人
   * @param {*} circleId 圈子
   */
  async findOwnAction(id, userId, circleId) {
    const sql = `SELECT * FROM ${this.tableName}
      WHERE id = ? AND userId = ? AND circleId = ? AND isDelete = 0`;
    return await this.querySql(sql, [id, userId, circleId]).then(rows => rows[0]);
  }

  /**
   * 查询操作（不做归属过滤，内部使用）
   * @param {*} id 操作 id
   */
  async findAction(id) {
    return await this.findById(id);
  }

  /**
   * 变更操作状态
   * @param {*} id 操作 id
   * @param {*} status 目标状态
   * @param {*} entityId 落库实体 id（确认时写入）
   */
  async updateStatus(id, status, entityId = null) {
    const sql = `UPDATE ${this.tableName}
      SET status = ?, entityId = ?, updatedAt = NOW()
      WHERE id = ? AND isDelete = 0`;
    return await this.executeSql(sql, [status, entityId, id]);
  }

  /**
   * 批量过期：到点仍为 pending 的操作置为 expired
   */
  async expirePending() {
    const sql = `UPDATE ${this.tableName}
      SET status = 'expired', updatedAt = NOW()
      WHERE status = 'pending' AND expireAt < NOW() AND isDelete = 0`;
    return await this.executeSql(sql);
  }
}

export default AiActionDao;
