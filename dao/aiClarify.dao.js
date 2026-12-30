import BaseModel from "../models/base.model.js";

/**
 * 助手追问数据访问（M6）
 * 一条会话可连续产生多条追问，答案与具体问题绑定。
 */
class AiClarifyDao extends BaseModel {
  constructor() {
    super("ai_clarify");
  }

  static toJson(value) {
    if (value === undefined || value === null) return null;
    return typeof value === "string" ? value : JSON.stringify(value);
  }

  static parseRow(row) {
    if (!row) return null;
    const parse = value => {
      if (value === null || value === undefined) return null;
      if (typeof value !== "string") return value;
      try {
        return JSON.parse(value);
      } catch (error) {
        return null;
      }
    };
    return {
      ...row,
      fields: parse(row.fields) || [],
      answers: parse(row.answers),
      meta: parse(row.meta)
    };
  }

  /**
   * 新建追问
   * @param {*} data { id, sessionId, circleId, userId, question, fields, meta, expireAt }
   * @param {*} connection 事务连接（可选）
   */
  async createClarify(data, connection = null) {
    const payload = {
      ...data,
      fields: AiClarifyDao.toJson(data.fields) || "[]",
      meta: AiClarifyDao.toJson(data.meta)
    };
    const { sql, values } = this.createSql(payload);
    return await this.executeSql(sql, values, connection);
  }

  async findById(id) {
    const sql = `SELECT * FROM ${this.tableName} WHERE id = ? AND isDelete = 0`;
    const rows = await this.querySql(sql, [id]);
    return AiClarifyDao.parseRow(rows[0]);
  }

  async findPendingBySession(sessionId) {
    const sql = `SELECT * FROM ${this.tableName}
      WHERE sessionId = ? AND status = 'pending' AND isDelete = 0
      ORDER BY createdAt DESC LIMIT 1`;
    const rows = await this.querySql(sql, [sessionId]);
    return AiClarifyDao.parseRow(rows[0]);
  }

  /**
   * 标记已回答：状态守卫保证只被提交一次（幂等）
   * @returns affectedRows，0 表示已被处理过
   */
  async markAnswered(id, sessionId, answers, connection = null) {
    const sql = `UPDATE ${this.tableName}
      SET status = 'answered', answers = ?, updatedAt = NOW()
      WHERE id = ? AND sessionId = ? AND status = 'pending' AND isDelete = 0`;
    const result = await this.executeSql(
      sql,
      [AiClarifyDao.toJson(answers) || "{}", id, sessionId],
      connection
    );
    return result?.affectedRows ?? 0;
  }

  /**
   * 标记跳过（用户不想回答，按空答案继续）
   */
  async markSkipped(id, sessionId, connection = null) {
    const sql = `UPDATE ${this.tableName}
      SET status = 'skipped', answers = '{}', updatedAt = NOW()
      WHERE id = ? AND sessionId = ? AND status = 'pending' AND isDelete = 0`;
    const result = await this.executeSql(sql, [id, sessionId], connection);
    return result?.affectedRows ?? 0;
  }

  /**
   * 单条过期（恢复前顺带判定，避免全表更新）
   */
  async expireOne(id) {
    const sql = `UPDATE ${this.tableName}
      SET status = 'expired', updatedAt = NOW()
      WHERE id = ? AND status = 'pending' AND expireAt < NOW() AND isDelete = 0`;
    return await this.executeSql(sql, [id]);
  }

  /**
   * 批量过期：只清到点仍未回答的记录
   */
  async expireOutdated() {
    const sql = `UPDATE ${this.tableName}
      SET status = 'expired', updatedAt = NOW()
      WHERE status = 'pending' AND expireAt < NOW() AND isDelete = 0`;
    return await this.executeSql(sql);
  }

  /**
   * 统计某会话已回答的问题（埋点与「连续追问上限」用）
   */
  async countAnswered(sessionId) {
    const sql = `SELECT COUNT(*) AS total FROM ${this.tableName}
      WHERE sessionId = ? AND status IN ('answered','skipped') AND isDelete = 0`;
    const rows = await this.querySql(sql, [sessionId]);
    return Number(rows[0]?.total || 0);
  }
}

export default AiClarifyDao;
