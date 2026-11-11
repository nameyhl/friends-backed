import BaseModel from "../models/base.model.js";

/**
 * 活动照片关联 DAO（D3-1）
 * 说明：本表物理删除，isDelete 恒为 0，仅用于兼容 BaseModel。
 */
class ActivityPhotoModel extends BaseModel {
  constructor() {
    super("activity_photo");
  }

  /**
   * 事务内创建照片关联
   * @param {*} data 关联数据
   * @param {*} connection 事务连接
   */
  async createWithConn(data, connection) {
    const { sql, values } = this.createSql(data);
    return await this.executeSql(sql, values, connection);
  }

  /**
   * 相册列表（时间线倒序，游标分页）
   * @param {*} options { activityId, cursor, size }
   * @returns 照片列表（多取一条用于判断 hasMore）
   */
  async listPhotos({ activityId, cursor, size }) {
    const conditions = ["ap.activityId = ?", "ap.isDelete = 0", "f.isDelete = 0"];
    const params = [activityId];
    if (cursor) {
      conditions.push("(ap.createdAt < ? OR (ap.createdAt = ? AND ap.id < ?))");
      params.push(cursor.createdAt, cursor.createdAt, cursor.id);
    }
    params.push(size);
    const sql = `SELECT f.id AS id, ap.id AS photoId, ap.activityId, ap.userId,
      f.id AS fileId, f.circleMapId, f.path, f.thumbPath, f.width, f.height,
      f.createdAt, DATE_FORMAT(f.createdAt, '%Y-%m-%d') AS date,
      DATE_FORMAT(ap.createdAt, '%Y-%m-%d %H:%i:%s') AS apCreatedAt,
      a.name AS activityName, a.location AS address,
      p.city, p.street, p.district, p.township,
      ap.userId AS uploader, u.nickname AS uploaderName
      FROM activity_photo ap
      JOIN files f ON f.id = ap.fileId
      LEFT JOIN activity a ON a.id = ap.activityId
      LEFT JOIN circle_map p ON p.id = f.circleMapId
      LEFT JOIN user u ON u.id = ap.userId
      WHERE ${conditions.join(" AND ")}
      ORDER BY ap.createdAt DESC, ap.id DESC
      LIMIT ?`;
    return await this.querySql(sql, params);
  }

  /**
   * 单张照片详情（A21 返回、A22 前置查询共用）
   * @param {*} photoId 关联ID
   */
  async findPhotoDetail(photoId) {
    const sql = `SELECT f.id AS id, ap.id AS photoId, ap.activityId, ap.userId,
      f.id AS fileId, f.circleMapId, f.path, f.thumbPath, f.width, f.height,
      f.createdAt, DATE_FORMAT(f.createdAt, '%Y-%m-%d') AS date,
      a.name AS activityName, a.location AS address,
      p.city, p.street, p.district, p.township,
      ap.userId AS uploader, u.nickname AS uploaderName
      FROM activity_photo ap
      JOIN files f ON f.id = ap.fileId
      LEFT JOIN activity a ON a.id = ap.activityId
      LEFT JOIN circle_map p ON p.id = f.circleMapId
      LEFT JOIN user u ON u.id = ap.userId
      WHERE ap.id = ? AND ap.isDelete = 0 AND f.isDelete = 0`;
    const rows = await this.querySql(sql, [photoId]);
    return rows[0] || null;
  }

  /**
   * 活动照片总数
   * @param {*} activityId 活动ID
   * @param {*} connection 事务连接
   */
  async countPhotos(activityId, connection = null) {
    const sql = `SELECT COUNT(*) AS total FROM activity_photo
      WHERE activityId = ? AND isDelete = 0`;
    const rows = await this.querySql(sql, [activityId], connection);
    return Number(rows[0]?.total || 0);
  }

  /**
   * 活动相册预览（最新 N 张）
   * @param {*} activityId 活动ID
   * @param {*} limit 数量
   */
  async getAlbumPreview(activityId, limit = 6) {
    const sql = `SELECT ap.id AS id, ap.id AS photoId, ap.userId,
      ap.fileId, f.path, f.thumbPath, f.width, f.height,
      DATE_FORMAT(f.createdAt, '%Y-%m-%d') AS date
      FROM activity_photo ap
      LEFT JOIN files f ON f.id = ap.fileId
      WHERE ap.activityId = ? AND ap.isDelete = 0 AND f.isDelete = 0
      ORDER BY ap.createdAt DESC, ap.id DESC
      LIMIT ?`;
    return await this.querySql(sql, [activityId, limit]);
  }

  /**
   * 查询照片关联及文件信息（删除鉴权用）
   * @param {*} id 关联ID
   */
  async findPhotoWithFile(id) {
    const sql = `SELECT ap.id AS photoId, ap.activityId, ap.fileId, ap.userId,
      ap.circleId, f.path
      FROM activity_photo ap
      LEFT JOIN files f ON f.id = ap.fileId
      WHERE ap.id = ? AND ap.isDelete = 0`;
    const rows = await this.querySql(sql, [id]);
    return rows[0] || null;
  }

  /**
   * 物理删除照片关联
   * @param {*} id 关联ID
   * @param {*} connection 事务连接
   */
  async deleteByIdWithConn(id, connection) {
    const sql = `DELETE FROM activity_photo WHERE id = ?`;
    return await this.executeSql(sql, [id], connection);
  }

  /**
   * 统计文件被活动照片引用的次数（物理删除后调用）
   * @param {*} fileId 文件ID
   * @param {*} connection 事务连接
   */
  async countByFileId(fileId, connection = null) {
    const sql = `SELECT COUNT(*) AS total FROM activity_photo WHERE fileId = ?`;
    const rows = await this.querySql(sql, [fileId], connection);
    return Number(rows[0]?.total || 0);
  }

  /**
   * 逻辑删除文件（引用计数归零后）
   * @param {*} fileId 文件ID
   * @param {*} connection 事务连接
   */
  async softDeleteFile(fileId, connection) {
    const sql = `UPDATE files SET isDelete = 1, updatedAt = NOW() WHERE id = ?`;
    return await this.executeSql(sql, [fileId], connection);
  }
}

export default ActivityPhotoModel;
