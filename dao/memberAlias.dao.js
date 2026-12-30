import BaseModel from "../models/base.model.js";

/**
 * 圈子成员别名数据访问（M6）
 * 别名按「圈子 + 人」存储：同一个人在 A 圈叫「小张」、在 B 圈叫「张总」互不影响。
 */
class MemberAliasDao extends BaseModel {
  constructor() {
    super("member_alias");
  }

  /**
   * 圈子内全部别名
   * @param {*} circleId 圈子ID
   */
  async listByCircle(circleId) {
    const sql = `SELECT * FROM ${this.tableName}
      WHERE circleId = ? AND isDelete = 0`;
    return await this.querySql(sql, [circleId]);
  }

  /**
   * 圈子成员（含头像与加入时间，用于消歧线索）
   * @param {*} circleId 圈子ID
   */
  async listCircleMembers(circleId) {
    const sql = `SELECT uc.userId AS userId,
                        uc.createdAt AS joinedAt,
                        uc.role AS role,
                        u.username AS username,
                        u.nickname AS nickname,
                        u.avatar AS avatar
      FROM user_circle uc
      JOIN user u ON u.id = uc.userId
      WHERE uc.circleId = ? AND uc.isDelete = 0 AND u.isDelete = 0`;
    return await this.querySql(sql, [circleId]);
  }

  /**
   * 候选人与当前用户的共同活动次数（消歧线索）
   * @param {*} circleId 圈子ID
   * @param {*} userIds 候选人 userId 列表
   */
  async countSharedActivities(circleId, userIds = []) {
    if (!Array.isArray(userIds) || userIds.length === 0) return {};
    const placeholders = userIds.map(() => "?").join(",");
    const sql = `SELECT ua.userId AS userId, COUNT(*) AS total
      FROM user_activity ua
      JOIN activity a ON a.id = ua.activityId
      WHERE a.circleId = ? AND a.isDelete = 0 AND ua.isDelete = 0
        AND ua.userId IN (${placeholders})
      GROUP BY ua.userId`;
    const rows = await this.querySql(sql, [circleId, ...userIds]);
    return rows.reduce((acc, row) => {
      acc[row.userId] = Number(row.total) || 0;
      return acc;
    }, {});
  }

  /**
   * 写入/更新别名（同一人同一称呼只保留一条，命中次数累加）
   * @param {*} data { id, circleId, userId, alias, normalized, pinyin, initials, source, createdBy }
   */
  async upsert(data) {
    const sql = `INSERT INTO ${this.tableName}
      (id, circleId, userId, alias, normalized, pinyin, initials, source, createdBy, hitCount, lastUsedAt, createdAt, updatedAt, isDelete)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), NOW(), NOW(), 0)
      ON DUPLICATE KEY UPDATE
        hitCount = hitCount + 1,
        alias = VALUES(alias),
        lastUsedAt = NOW(),
        updatedAt = NOW(),
        isDelete = 0`;
    return await this.executeSql(sql, [
      data.id,
      data.circleId,
      data.userId,
      data.alias,
      data.normalized,
      data.pinyin || null,
      data.initials || null,
      data.source || "learned",
      data.createdBy || null
    ]);
  }

  /**
   * 命中次数 +1（已有别名被再次确认）
   */
  async incrementHit(circleId, userId, normalized) {
    const sql = `UPDATE ${this.tableName}
      SET hitCount = hitCount + 1, lastUsedAt = NOW(), updatedAt = NOW()
      WHERE circleId = ? AND userId = ? AND normalized = ? AND isDelete = 0`;
    return await this.executeSql(sql, [circleId, userId, normalized]);
  }

  /**
   * 某人的全部别名（用于展示与管理）
   */
  async listByUser(circleId, userId) {
    const sql = `SELECT * FROM ${this.tableName}
      WHERE circleId = ? AND userId = ? AND isDelete = 0
      ORDER BY hitCount DESC`;
    return await this.querySql(sql, [circleId, userId]);
  }

  /**
   * 删除别名（仅本人录入的可删）
   */
  async remove(id, circleId, createdBy) {
    const sql = `UPDATE ${this.tableName}
      SET isDelete = 1, updatedAt = NOW()
      WHERE id = ? AND circleId = ? AND createdBy = ?`;
    return await this.executeSql(sql, [id, circleId, createdBy]);
  }
}

export default MemberAliasDao;
