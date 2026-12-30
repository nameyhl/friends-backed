import BaseModel from "../models/base.model.js";

/**
 * 圈子公告数据访问（D7-1）
 */
class CircleAnnouncementDao extends BaseModel {
  constructor() {
    super("circle_announcement");
  }

  /**
   * 新增公告
   * @param {*} data 公告数据
   * @param {*} connection 事务连接
   */
  async createAnnouncement(data, connection = null) {
    const { sql, values } = this.createSql(data);
    return await this.executeSql(sql, values, connection);
  }

  /**
   * 公告列表（置顶优先，其次按发布时间倒序）
   * @param {*} circleId 圈子id
   */
  async listByCircle(circleId) {
    const sql = `SELECT a.*, u.nickname AS creatorName, u.username AS creatorUsername
      FROM ${this.tableName} a
      LEFT JOIN user u ON u.id = a.creatorId
      WHERE a.circleId = ? AND a.isDelete = 0
      ORDER BY a.pinned DESC, a.createdAt DESC, a.id DESC`;
    return await this.querySql(sql, [circleId]);
  }

  /**
   * 锁定并统计有效公告（事务内使用，保证最多 3 条）
   * @param {*} circleId 圈子id
   * @param {*} connection 事务连接
   */
  async lockActiveByCircle(circleId, connection) {
    const sql = `SELECT id FROM ${this.tableName}
      WHERE circleId = ? AND isDelete = 0 FOR UPDATE`;
    return await this.querySql(sql, [circleId], connection);
  }

  /**
   * 查询圈子内公告
   * @param {*} id 公告id
   * @param {*} circleId 圈子id
   */
  async findAnnouncement(id, circleId) {
    return await this.getOne({ id, circleId });
  }

  /**
   * 取消同圈其他公告置顶（含已逻辑删除行，避免脏数据干扰）
   * @param {*} circleId 圈子id
   * @param {*} keepId 需要保留的公告id
   * @param {*} connection 事务连接
   */
  async unpinOthers(circleId, keepId, connection = null) {
    const sql = `UPDATE ${this.tableName} SET pinned = 0
      WHERE circleId = ? AND pinned = 1 AND id <> ? AND isDelete = 0`;
    return await this.executeSql(sql, [circleId, keepId], connection);
  }

  /**
   * 设置置顶
   * @param {*} id 公告id
   * @param {*} circleId 圈子id
   * @param {*} pinned 0/1
   * @param {*} connection 事务连接
   */
  async setPinned(id, circleId, pinned, connection = null) {
    const sql = `UPDATE ${this.tableName} SET pinned = ?
      WHERE id = ? AND circleId = ? AND isDelete = 0`;
    return await this.executeSql(sql, [pinned, id, circleId], connection);
  }

  /**
   * 逻辑删除公告
   * @param {*} id 公告id
   * @param {*} circleId 圈子id
   */
  async softDelete(id, circleId) {
    const sql = `UPDATE ${this.tableName} SET isDelete = 1
      WHERE id = ? AND circleId = ? AND isDelete = 0`;
    const result = await this.executeSql(sql, [id, circleId]);
    return result.affectedRows;
  }

  /**
   * 取一条最该被顶掉的公告（优先非置顶、最早发布）
   * 用于「活动取消」这类系统公告在达到条数上限时腾位置
   * @param {*} circleId 圈子id
   * @param {*} connection 事务连接
   */
  async findOldestReplaceable(circleId, connection = null) {
    const sql = `SELECT id FROM ${this.tableName}
      WHERE circleId = ? AND isDelete = 0
      ORDER BY pinned ASC, createdAt ASC, id ASC
      LIMIT 1`;
    const rows = await this.querySql(sql, [circleId], connection);
    return rows[0]?.id || null;
  }
}

export default CircleAnnouncementDao;
