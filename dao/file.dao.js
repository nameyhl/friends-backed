import BaseModel from "../models/base.model.js";
import { buildPointVisibilityClause } from "../utils/visibility.js";

/**
 * 文件数据访问层
 * @class
 * @extends BaseModel
 * 数据库字段
 * @param {*} id 文件ID
 * @param {*} name 文件名
 * @param {*} path 文件路径
 * @param {*} uploader 上传人ID
 * @param {*} createdAt 创建时间
 * @param {*} updatedAt 更新时间
 * @param {*} circleMapId 地图ID
 * @description 用于处理文件相关的数据库操作
 */

class FileDao extends BaseModel {
  constructor() {
    super("files");
  }
  /**
   * 上传文件
   * @async
   * @function upload
   * @param {*} file 文件对象
   * @returns {Promise<*>} 上传后的文件对象
   * @description 用于上传文件到数据库
   */
  // 上传文件
  async upload(file) {
    return await this.create(file);
  }

  /**
   * 事务内创建文件记录（供活动相册 A21 使用，不查回）
   * @param {*} data 文件数据
   * @param {*} connection 事务连接
   */
  async createWithConn(data, connection) {
    const { sql, values } = this.createSql(data);
    return await this.executeSql(sql, values, connection);
  }

  /**
   * 获取文件
   * @async
   * @function getFile
   * @param {*} id 文件ID
   * @returns {Promise<*>} 文件内容
   * @description 用于从数据库中获取文件内容
   */
  // 获取文件
  async getFile(id) {
    return await this.findByParams({ circleMapId: id });
  }

  async deleteByCircleMapId(circleMapId, connection = null) {
    const sql = `UPDATE ${this.tableName} SET isDelete = 1 WHERE circleMapId = ?`;
    return await this.executeSql(sql, [circleMapId], connection);
  }

  async deleteByCircleMapIds(circleMapIds, connection = null) {
    if (circleMapIds.length === 0) return;
    const placeholders = circleMapIds.map(() => "?").join(",");
    const sql = `UPDATE ${this.tableName} SET isDelete = 1 WHERE circleMapId IN (${placeholders})`;
    return await this.executeSql(sql, circleMapIds, connection);
  }

  async getFilePathsByCircleMapId(circleMapId, connection = null) {
    const sql = `SELECT path FROM ${this.tableName} WHERE circleMapId = ? AND isDelete = 0`;
    const result = await this.querySql(sql, [circleMapId], connection);
    return result.map(item => item.path);
  }

  async getScopedPictures(circleId, { scope = "point", circleMapId, city, district, township, startTime, endTime, cursor, limit = 20, userId = "" }) {
    const visibility = buildPointVisibilityClause("m", userId);
    const conditions = [
      "f.isDelete = 0",
      "m.isDelete = 0",
      "m.circleId = ?",
      visibility.sql,
    ];
    const params = [circleId, ...visibility.params];

    if (scope === "point") {
      conditions.push("m.id = ?");
      params.push(circleMapId);
    } else if (scope === "city") {
      conditions.push("COALESCE(NULLIF(m.city, ''), NULLIF(m.province, ''), NULLIF(m.address, '')) = ?");
      params.push(city);
    } else if (scope === "street") {
      if (city) {
        conditions.push("COALESCE(NULLIF(m.city, ''), NULLIF(m.province, ''), NULLIF(m.address, '')) = ?");
        params.push(city);
      }
      conditions.push("COALESCE(m.district, '') = ?", "COALESCE(m.township, '') = ?");
      params.push(district || "", township || "");
    } else {
      throw new Error("scope 参数无效");
    }

    if (startTime) {
      conditions.push("f.createdAt >= ?");
      params.push(startTime);
    }
    if (endTime) {
      conditions.push("f.createdAt <= ?");
      params.push(endTime);
    }
    if (cursor) {
      conditions.push("(f.createdAt < ? OR (f.createdAt = ? AND f.id < ?))");
      params.push(cursor.createdAt, cursor.createdAt, cursor.id);
    }

    const sql = `SELECT f.*, m.address, m.city, m.district, m.township
      FROM ${this.tableName} f
      INNER JOIN circle_map m ON m.id = f.circleMapId
      WHERE ${conditions.join(" AND ")}
      ORDER BY f.createdAt DESC, f.id DESC
      LIMIT ?`;
    params.push(limit + 1);
    return await this.querySql(sql, params);
  }

  /**
   * 时间回忆合并查询（D3-2/A23）：地点照片 UNION ALL 活动照片
   * 说明：
   * 1. 地点侧排除已被活动相册引用的文件（activity_photo），避免同一文件重复出现；
   * 2. 活动侧仅在活动结束后纳入（a.endTime < NOW()），无需任何归档状态位；
   * 3. 活动地址取 activity.location，为空时回退活动名，绝不触发高德请求。
   * @param {*} circleId 圈子ID
   * @param {*} options { startTime, endTime }
   * @returns 合并后的照片行（createdAt DESC）
   */
  async getMemoryRows(circleId, { startTime, endTime, userId = "" } = {}) {
    const visibility = buildPointVisibilityClause("cm", userId);
    const pointConditions = [
      "cm.circleId = ?",
      "cm.isDelete = 0",
      "f.isDelete = 0",
      "NOT EXISTS (SELECT 1 FROM activity_photo ap0 WHERE ap0.fileId = f.id)",
      visibility.sql,
    ];
    const pointParams = [circleId, ...visibility.params];

    const activityConditions = [
      "a.circleId = ?",
      "a.isDelete = 0",
      "ap.isDelete = 0",
      "f.isDelete = 0",
      "a.endTime < NOW()",
    ];
    const activityParams = [circleId];

    if (startTime) {
      pointConditions.push("f.createdAt >= ?");
      pointParams.push(startTime);
      activityConditions.push("f.createdAt >= ?");
      activityParams.push(startTime);
    }
    if (endTime) {
      pointConditions.push("f.createdAt <= ?");
      pointParams.push(endTime);
      activityConditions.push("f.createdAt <= ?");
      activityParams.push(endTime);
    }

    const sql = `SELECT f.id AS fileId, f.circleMapId, f.name, f.createdAt, f.updatedAt,
        f.path, f.thumbPath, f.width, f.height, f.uploader, f.description,
        cm.address AS address, c.name AS circleName, c.id AS circleId,
        u.nickname, u.username,
        'point' AS source, NULL AS activityId, NULL AS activityName,
        DATE_FORMAT(f.createdAt, '%Y-%m-%d') AS date
      FROM ${this.tableName} f
      JOIN circle_map cm ON cm.id = f.circleMapId
      LEFT JOIN circle c ON c.id = cm.circleId
      LEFT JOIN user u ON u.id = f.uploader
      WHERE ${pointConditions.join(" AND ")}
      UNION ALL
      SELECT f.id AS fileId, f.circleMapId, f.name, f.createdAt, f.updatedAt,
        f.path, f.thumbPath, f.width, f.height, f.uploader, f.description,
        COALESCE(NULLIF(a.location, ''), a.name) AS address, c.name AS circleName,
        a.circleId, u.nickname, u.username,
        'activity' AS source, a.id AS activityId, a.name AS activityName,
        DATE_FORMAT(f.createdAt, '%Y-%m-%d') AS date
      FROM activity_photo ap
      JOIN ${this.tableName} f ON f.id = ap.fileId
      JOIN activity a ON a.id = ap.activityId
      LEFT JOIN circle c ON c.id = a.circleId
      LEFT JOIN user u ON u.id = f.uploader
      WHERE ${activityConditions.join(" AND ")}
      ORDER BY createdAt DESC, fileId DESC`;

    return await this.querySql(sql, [...pointParams, ...activityParams]);
  }

  /**
   * 时间回忆时间刻度（D3-2/A23）：地点照片 + 已结束活动照片的日期集合
   * @param {*} circleId 圈子ID
   * @returns 日期字符串数组（YYYY-MM-DD，升序）
   */
  async getMemoryDates(circleId, userId = "") {
    const visibility = buildPointVisibilityClause("cm", userId);
    const sql = `SELECT d.date FROM (
        SELECT DISTINCT DATE_FORMAT(f.createdAt, '%Y-%m-%d') AS date
        FROM ${this.tableName} f
        JOIN circle_map cm ON cm.id = f.circleMapId
        WHERE cm.circleId = ? AND cm.isDelete = 0 AND f.isDelete = 0
          AND NOT EXISTS (SELECT 1 FROM activity_photo ap0 WHERE ap0.fileId = f.id)
          AND ${visibility.sql}
        UNION
        SELECT DISTINCT DATE_FORMAT(f.createdAt, '%Y-%m-%d') AS date
        FROM activity_photo ap
        JOIN ${this.tableName} f ON f.id = ap.fileId
        JOIN activity a ON a.id = ap.activityId
        WHERE a.circleId = ? AND a.isDelete = 0 AND ap.isDelete = 0
          AND f.isDelete = 0 AND a.endTime < NOW()
      ) d
      ORDER BY d.date ASC`;
    const rows = await this.querySql(sql, [
      circleId,
      ...visibility.params,
      circleId,
    ]);
    return rows.map(row => row.date);
  }
}

export default FileDao;
