import BaseModel from "../models/base.model.js";

class NotificationModel extends BaseModel {
  constructor() {
    super("notification");
  }

  /**
   * 写入消息（收件人维度）
   * @param {*} data 消息数据
   * @param {*} connection 事务连接（可选）
   */
  async insert(data, connection = null) {
    const sql = `INSERT INTO notification
      (id, circleId, userId, actorId, type, title, content, targetType, targetId,
       dedupeKey, isRead, readAt, createdAt, updatedAt, isDelete)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NOW(), NOW(), 0)`;
    return await this.executeSql(
      sql,
      [
        data.id,
        data.circleId,
        data.userId,
        data.actorId,
        data.type,
        data.title,
        data.content,
        data.targetType,
        data.targetId,
        data.dedupeKey,
      ],
      connection
    );
  }

  /**
   * 消息列表（时间线倒序，游标分页）
   * @param {*} options 查询参数
   * @returns 消息列表（多取一条用于判断 hasMore）
   */
  async listByUser({ userId, circleId, type, cursor, size }) {
    const conditions = ["n.userId = ?", "n.circleId = ?", "n.isDelete = 0"];
    const params = [userId, circleId];
    if (type) {
      conditions.push("n.type = ?");
      params.push(type);
    }
    if (cursor) {
      conditions.push("(n.createdAt < ? OR (n.createdAt = ? AND n.id < ?))");
      params.push(cursor.createdAt, cursor.createdAt, cursor.id);
    }
    params.push(size);
    const sql = `SELECT n.id, n.type, n.title, n.content, n.actorId, n.targetType,
      n.targetId, n.isRead, n.readAt, n.createdAt,
      u.nickname AS actorName, u.avatar AS actorAvatar
      FROM notification n
      LEFT JOIN user u ON u.id = n.actorId
      WHERE ${conditions.join(" AND ")}
      ORDER BY n.createdAt DESC, n.id DESC
      LIMIT ?`;
    return await this.querySql(sql, params);
  }

  /**
   * 统计未读数
   * @param {*} options 查询条件
   * @returns 未读数
   */
  async countUnread({ userId, circleId, type }) {
    const conditions = ["userId = ?", "circleId = ?", "isRead = 0", "isDelete = 0"];
    const params = [userId, circleId];
    if (type) {
      conditions.push("type = ?");
      params.push(type);
    }
    const rows = await this.querySql(
      `SELECT COUNT(*) AS total FROM notification WHERE ${conditions.join(" AND ")}`,
      params
    );
    return Number(rows[0]?.total || 0);
  }

  /**
   * 按类型统计当前圈子未读数
   * @param {*} options 查询条件
   * @returns 各类型未读数
   */
  async countUnreadByType({ userId, circleId }) {
    const rows = await this.querySql(
      `SELECT type, COUNT(*) AS total FROM notification
        WHERE userId = ? AND circleId = ? AND isRead = 0 AND isDelete = 0
        GROUP BY type`,
      [userId, circleId]
    );
    return rows.map(item => ({
      type: item.type,
      total: Number(item.total || 0),
    }));
  }

  /**
   * 查询收件人自己的消息
   * @param {*} options 查询条件
   * @returns 消息或 null
   */
  async findOwned({ id, userId, circleId }) {
    const rows = await this.querySql(
      `SELECT * FROM notification
        WHERE id = ? AND userId = ? AND circleId = ? AND isDelete = 0`,
      [id, userId, circleId]
    );
    return rows[0] || null;
  }

  /**
   * 标记单条已读
   * @param {*} options 更新条件
   * @returns 影响行数
   */
  async markRead({ id, userId, circleId }) {
    const result = await this.executeSql(
      `UPDATE notification SET isRead = 1, readAt = NOW(), updatedAt = NOW()
        WHERE id = ? AND userId = ? AND circleId = ? AND isDelete = 0`,
      [id, userId, circleId]
    );
    return result.affectedRows;
  }

  /**
   * 全部标记已读
   * @param {*} options 更新条件
   * @returns 本次更新行数
   */
  async markAllRead({ userId, circleId, type }) {
    const conditions = ["userId = ?", "circleId = ?", "isRead = 0", "isDelete = 0"];
    const params = [userId, circleId];
    if (type) {
      conditions.push("type = ?");
      params.push(type);
    }
    const result = await this.executeSql(
      `UPDATE notification SET isRead = 1, readAt = NOW(), updatedAt = NOW()
        WHERE ${conditions.join(" AND ")}`,
      params
    );
    return result.affectedRows;
  }

  /**
   * 按圈子汇总当前用户未读数（用于角标与切圈红点）
   * @param {string} userId 用户ID
   * @returns 各圈子未读数
   */
  async unreadSummary(userId) {
    const sql = `SELECT c.id AS circleId, COUNT(n.id) AS unread
      FROM circle c
      LEFT JOIN user_circle uc
        ON uc.circleId = c.id AND uc.userId = ? AND uc.isDelete = 0
      LEFT JOIN notification n
        ON n.circleId = c.id AND n.userId = ? AND n.isRead = 0 AND n.isDelete = 0
      WHERE c.isDelete = 0 AND (uc.userId IS NOT NULL OR c.creator = ?)
      GROUP BY c.id
      ORDER BY unread DESC, c.id ASC`;
    const rows = await this.querySql(sql, [userId, userId, userId]);
    return rows.map(item => ({
      circleId: item.circleId,
      unread: Number(item.unread || 0),
    }));
  }
}

export default NotificationModel;
