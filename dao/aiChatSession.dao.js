import BaseModel from "../models/base.model.js";

/**
 * 助手会话数据访问（M6）
 * 会话保存「挂起现场」：完整 messages、未执行的 tool_calls、已执行的工具结果与已消耗轮次。
 * 主键为服务端签发，不能用 BaseModel.create 的 insertId 回查。
 */
class AiChatSessionDao extends BaseModel {
  constructor() {
    super("ai_chat_session");
  }

  /**
   * 落库 JSON 列：允许传对象或字符串
   */
  static toJson(value) {
    if (value === undefined || value === null) return null;
    return typeof value === "string" ? value : JSON.stringify(value);
  }

  /**
   * 从行记录还原成可直接使用的对象
   */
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
      history: parse(row.history) || [],
      pendingCalls: parse(row.pendingCalls),
      doneResults: parse(row.doneResults) || {}
    };
  }

  /**
   * 新建会话
   * @param {*} data { id, circleId, userId, history, pendingCalls, doneResults, iteration, expireAt }
   * @param {*} connection 事务连接（可选）
   */
  async createSession(data, connection = null) {
    const payload = {
      ...data,
      history: AiChatSessionDao.toJson(data.history) || "[]",
      pendingCalls: AiChatSessionDao.toJson(data.pendingCalls),
      doneResults: AiChatSessionDao.toJson(data.doneResults)
    };
    const { sql, values } = this.createSql(payload);
    return await this.executeSql(sql, values, connection);
  }

  /**
   * 读取并锁住会话（恢复时防止并发重复提交）
   * @param {*} id 会话ID
   * @param {*} userId 发起人
   * @param {*} circleId 圈子
   * @param {*} connection 事务连接
   */
  async lockActive(id, userId, circleId, connection) {
    const sql = `SELECT * FROM ${this.tableName}
      WHERE id = ? AND userId = ? AND circleId = ? AND status = 'active' AND isDelete = 0
      FOR UPDATE`;
    const rows = await this.querySql(sql, [id, userId, circleId], connection);
    return AiChatSessionDao.parseRow(rows[0]);
  }

  /**
   * 不锁读会话（只做状态预检）
   */
  async findOwn(id, userId, circleId) {
    const sql = `SELECT * FROM ${this.tableName}
      WHERE id = ? AND userId = ? AND circleId = ? AND isDelete = 0`;
    const rows = await this.querySql(sql, [id, userId, circleId]);
    return AiChatSessionDao.parseRow(rows[0]);
  }

  /**
   * 恢复后回写会话：清空挂起现场，轮次累加
   */
  async saveResume(id, { history, iteration }, connection) {
    const sql = `UPDATE ${this.tableName}
      SET history = ?, pendingCalls = NULL, doneResults = NULL, iteration = ?, updatedAt = NOW()
      WHERE id = ? AND status = 'active' AND isDelete = 0`;
    return await this.executeSql(
      sql,
      [AiChatSessionDao.toJson(history) || "[]", Number(iteration) || 0, id],
      connection
    );
  }

  /**
   * 再次挂起时更新现场（同一会话连续追问）
   */
  async savePause(id, { history, pendingCalls, doneResults, iteration }, connection) {
    const sql = `UPDATE ${this.tableName}
      SET history = ?, pendingCalls = ?, doneResults = ?, iteration = ?, updatedAt = NOW()
      WHERE id = ? AND status = 'active' AND isDelete = 0`;
    return await this.executeSql(
      sql,
      [
        AiChatSessionDao.toJson(history) || "[]",
        AiChatSessionDao.toJson(pendingCalls),
        AiChatSessionDao.toJson(doneResults),
        Number(iteration) || 0,
        id
      ],
      connection
    );
  }

  /**
   * 关闭会话（回答完成或用户取消）
   */
  async closeSession(id, status = "closed", connection = null) {
    const sql = `UPDATE ${this.tableName}
      SET status = ?, pendingCalls = NULL, doneResults = NULL, updatedAt = NOW()
      WHERE id = ? AND isDelete = 0`;
    return await this.executeSql(sql, [status, id], connection);
  }

  /**
   * 批量过期（只处理到点的 active 会话，避免全表扫描带来的写放大）
   */
  async expireOutdated() {
    const sql = `UPDATE ${this.tableName}
      SET status = 'expired', updatedAt = NOW()
      WHERE status = 'active' AND expireAt < NOW() AND isDelete = 0`;
    return await this.executeSql(sql);
  }
}

export default AiChatSessionDao;
