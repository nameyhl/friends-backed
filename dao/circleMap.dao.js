import BaseModel from "../models/base.model.js";
import db from "../configs/db.config.js";
import FileModel from "./file.dao.js";
import { buildPointVisibilityClause } from "../utils/visibility.js";

class CircleMapModel extends BaseModel {
  constructor() {
    super("circle_map");
    this.fileModel = new FileModel();
  }

  /**
   * 创建圈子点亮的地图
   * @param {*} circleMap 圈子点亮的地图对象
   * @param {*} connection 事务连接（可选）
   * @returns 创建的圈子点亮的地图对象
   */
  async createCircleMap(circleMap, connection = null) {
    try {
      if (connection) {
        const { sql, values } = this.createSql(circleMap);
        await this.executeSql(sql, values, connection);
      } else {
        await this.create(circleMap);
      }
      return circleMap;
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  /**
   * 可见范围过滤条件（F8/D8-1）
   * circle 圈子全员可见；self 仅创建者；custom 创建者 + 授权成员
   * @param {string} alias 表别名
   * @param {string} userId 当前用户ID
   * @returns {{sql: string, params: Array}} SQL 片段与参数
   */
  getVisibilityClause(alias, userId) {
    return buildPointVisibilityClause(alias || this.tableName, userId);
  }

  /**
   * 覆盖式保存指定成员可见授权（custom 可见范围）
   * @param {string} circleMapId 点位ID
   * @param {Array<string>} userIds 可见成员ID
   * @param {*} connection 事务连接
   */
  async replaceVisibilityUsers(circleMapId, userIds, connection = null) {
    await this.executeSql(
      `UPDATE circle_map_visibility SET isDelete = 1 WHERE circleMapId = ?`,
      [circleMapId],
      connection
    );
    for (const userId of userIds) {
      await this.executeSql(
        `INSERT INTO circle_map_visibility (id, circleMapId, userId, isDelete)
          VALUES (?, ?, ?, 0)
          ON DUPLICATE KEY UPDATE isDelete = 0, updatedAt = NOW()`,
        [`${circleMapId}_${userId}`, circleMapId, userId],
        connection
      );
    }
  }

  /**
   * 查询指定成员可见授权列表
   * @param {string} circleMapId 点位ID
   * @returns 授权成员ID数组
   */
  async listVisibilityUserIds(circleMapId) {
    const rows = await this.querySql(
      `SELECT userId FROM circle_map_visibility WHERE circleMapId = ? AND isDelete = 0`,
      [circleMapId]
    );
    return rows.map(item => item.userId);
  }

  /**
   * 获取所有圈子点亮的地图
   * @returns 所有圈子点亮的地图对象
   */
  async getAllCircleMaps() {
    try {
      return await this.findAll();
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  /**
   * 获取圈子点亮的地图（应用可见范围过滤）
   * @param {*} id 圈图ID
   * @param {string} userId 当前用户ID
   * @returns 当前用户可见的圈图点亮的地图对象
   */
  async findById(id, userId = "") {
    try {
      const visibility = this.getVisibilityClause(this.tableName, userId);
      const sql = `SELECT * FROM ${this.tableName}
        WHERE circleId = ? AND isDelete = 0 AND ${visibility.sql}`;
      return await this.querySql(sql, [id, ...visibility.params]);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  /**
   * 根据地图ID获取单个地图
   * @param {*} mapId 地图ID
   * @returns 地图对象
   */
  async findByMapId(mapId) {
    try {
      const sql = `SELECT * FROM ${this.tableName} WHERE id = ? AND isDelete = 0`;
      return await this.query(sql, [mapId]);
    } catch (error) {
      throw error;
    }
  }

  async deleteByCircleId(circleId, connection = null) {
    const sql = `UPDATE ${this.tableName} SET isDelete = 1 WHERE circleId = ?`;
    return await this.executeSql(sql, [circleId], connection);
  }

  async getMapIdsByCircleId(circleId, connection = null) {
    const sql = `SELECT id FROM ${this.tableName} WHERE circleId = ? AND isDelete = 0`;
    const result = await this.querySql(sql, [circleId], connection);
    return result.map(item => item.id);
  }

  /**
   * 根据地图ID和圈子ID获取单个地图（用于归属校验）
   * @param {string} mapId 地图ID
   * @param {string} circleId 圈子ID
   * @returns 地图对象数组
   */
  async findByMapIdAndCircleId(mapId, circleId) {
    const sql = `SELECT * FROM ${this.tableName} WHERE id = ? AND circleId = ? AND isDelete = 0`;
    return await this.query(sql, [mapId, circleId]);
  }

  async deleteCircleMap(id, circleId) {
    await db.transaction(async (connection) => {
      const sql = `UPDATE ${this.tableName} SET isDelete = 1 WHERE id = ? AND circleId = ?`;
      await this.executeSql(sql, [id, circleId], connection);
      await this.fileModel.deleteByCircleMapId(id, connection);
    });
    return id;
  }

  /**
   * 获取所有解锁的地图ID（应用可见范围过滤）
   * @param {string} circleId 圈子ID
   * @param {string} userId 当前用户ID
   * @returns 可见的城市/街道聚合列表
   */
  async getCircleMapAggregateByCircleId(circleId, userId = "") {
    const [cities, streets] = await Promise.all([
      this.getCityAggregateByCircleId(circleId, userId),
      this.getStreetAggregateByCircleId(circleId, userId),
    ]);
    return [
      ...cities.map(item => ({
        ...item,
        level: "city",
        key: `city:${item.city}`,
      })),
      ...streets.map(item => ({
        ...item,
        level: "street",
        key: `street:${item.city}:${item.district}:${item.township}`,
      })),
    ];
  }

  /**
   * 按城市聚合同一圈子下的点位（应用可见范围过滤）
   * @param {*} circleId 圈子ID
   * @param {string} userId 当前用户ID
   * @returns 城市聚合列表
   */
  async getCityAggregateByCircleId(circleId, userId = "") {
    const visibility = this.getVisibilityClause(this.tableName, userId);
    const cityExpression = `COALESCE(NULLIF(${this.tableName}.city, ''), NULLIF(${this.tableName}.province, ''), NULLIF(${this.tableName}.address, ''))`;
    const streetExpression = `CASE
      WHEN COALESCE(${this.tableName}.district, '') <> '' AND COALESCE(${this.tableName}.township, '') <> ''
      THEN CONCAT(${this.tableName}.district, '|', ${this.tableName}.township)
      ELSE NULL
    END`;
    const sql = `SELECT
      ${cityExpression} AS city,
      AVG(CAST(${this.tableName}.latitude AS DECIMAL(12, 8))) AS latitude,
      AVG(CAST(${this.tableName}.longitude AS DECIMAL(12, 8))) AS longitude,
      COUNT(DISTINCT ${streetExpression}) AS streetCount,
      COUNT(*) AS pointCount,
      COALESCE(SUM(photo.photoTotal), 0) AS photoCount,
      MAX(${this.tableName}.createdAt) AS latestCreatedAt
      FROM ${this.tableName}
      LEFT JOIN (
        SELECT circleMapId, COUNT(*) AS photoTotal
        FROM ${this.fileModel.tableName}
        WHERE isDelete = 0
        GROUP BY circleMapId
      ) photo ON photo.circleMapId = ${this.tableName}.id
      WHERE ${this.tableName}.circleId = ? AND ${this.tableName}.isDelete = 0
        AND ${visibility.sql}
      GROUP BY ${cityExpression}
      ORDER BY latestCreatedAt DESC, city ASC`;
    return await this.querySql(sql, [circleId, ...visibility.params]);
  }

  /**
   * 按城市 + 区县 + 街道聚合同一圈子下的点位（应用可见范围过滤）
   * @param {*} circleId 圈子ID
   * @param {string} userId 当前用户ID
   * @returns 街道聚合列表
   */
  async getStreetAggregateByCircleId(circleId, userId = "") {
    const visibility = this.getVisibilityClause(this.tableName, userId);
    const cityExpression = `COALESCE(NULLIF(${this.tableName}.city, ''), NULLIF(${this.tableName}.province, ''), NULLIF(${this.tableName}.address, ''))`;
    const districtExpression = `${this.tableName}.district`;
    const townshipExpression = `${this.tableName}.township`;
    const sql = `SELECT
      ${cityExpression} AS city,
      ${districtExpression} AS district,
      ${townshipExpression} AS township,
      CONCAT(${districtExpression}, ${townshipExpression}) AS street,
      AVG(CAST(${this.tableName}.latitude AS DECIMAL(12, 8))) AS latitude,
      AVG(CAST(${this.tableName}.longitude AS DECIMAL(12, 8))) AS longitude,
      COUNT(*) AS pointCount,
      COALESCE(SUM(photo.photoTotal), 0) AS photoCount,
      MAX(${this.tableName}.createdAt) AS latestCreatedAt
      FROM ${this.tableName}
      LEFT JOIN (
        SELECT circleMapId, COUNT(*) AS photoTotal
        FROM ${this.fileModel.tableName}
        WHERE isDelete = 0
        GROUP BY circleMapId
      ) photo ON photo.circleMapId = ${this.tableName}.id
      WHERE ${this.tableName}.circleId = ? AND ${this.tableName}.isDelete = 0
        AND COALESCE(${districtExpression}, '') <> '' AND COALESCE(${townshipExpression}, '') <> ''
        AND ${visibility.sql}
      GROUP BY ${cityExpression}, ${districtExpression}, ${townshipExpression}
      ORDER BY latestCreatedAt DESC, street ASC`;
    return await this.querySql(sql, [circleId, ...visibility.params]);
  }

  /**
   * 首屏点位列表（应用可见范围过滤）
   * @param {string} circleId 圈子ID
   * @param {string} userId 当前用户ID
   * @returns 点位数组
   */
  async getCircleMapPointsByCircleId(circleId, userId = "") {
    const visibility = this.getVisibilityClause(this.tableName, userId);
    const sql = `SELECT * FROM ${this.tableName}
      WHERE circleId = ? AND isDelete = 0 AND ${visibility.sql}
      ORDER BY createdAt DESC, id DESC`;
    return await this.querySql(sql, [circleId, ...visibility.params]);
  }

  async getUnlockedCircleMapIds(circleId) {
    try {
      return await this.findByParams({ circleId: circleId, isDelete: 0 });
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  /**
   * 分页查询地址字段缺失、需要回填的点位
   * @param {*} options 查询参数
   * @param {string} options.circleId 圈子ID（可选）
   * @param {number} options.limit 单批数量
   * @param {string} options.afterId 上一批最后一条记录的ID（游标，避免失败记录导致死循环）
   * @returns 点位列表
   */
  async getPointsNeedingAddressBackfill({ circleId, limit = 50, afterId = "" } = {}) {
    const conditions = [
      "isDelete = 0",
      "(COALESCE(province, '') = '' OR COALESCE(city, '') = '' OR COALESCE(district, '') = '' OR COALESCE(township, '') = '')",
    ];
    const params = [];
    if (circleId) {
      conditions.push("circleId = ?");
      params.push(circleId);
    }
    if (afterId) {
      conditions.push("id > ?");
      params.push(afterId);
    }
    params.push(limit);
    const sql = `SELECT id, circleId, longitude, latitude, province, city, district, township
      FROM ${this.tableName}
      WHERE ${conditions.join(" AND ")}
      ORDER BY id ASC
      LIMIT ?`;
    return await this.querySql(sql, params);
  }

  /**
   * 按ID回填地址字段
   * @param {string} id 点位ID
   * @param {*} address 地址字段
   * @returns 更新结果
   */
  async updateAddressById(id, address = {}) {
    const allowedFields = [
      "province",
      "city",
      "district",
      "township",
      "street",
      "formatted_address",
      "location_level",
    ];
    const fields = allowedFields.filter(key => address[key] !== undefined);
    if (!fields.length) return null;
    const setClause = fields.map(key => `${key} = ?`).join(", ");
    const sql = `UPDATE ${this.tableName} SET ${setClause}, updatedAt = NOW() WHERE id = ? AND isDelete = 0`;
    const values = [...fields.map(key => address[key]), id];
    return await this.executeSql(sql, values);
  }

  /**
   * 统计地址层级填充率（M0 闸口⑤）
   * @param {string} circleId 圈子ID（可选）
   * @returns 各层级非空条数
   */
  async getAddressFillStats(circleId) {
    const conditions = ["isDelete = 0"];
    const params = [];
    if (circleId) {
      conditions.push("circleId = ?");
      params.push(circleId);
    }
    const sql = `SELECT COUNT(*) AS total,
      SUM(COALESCE(province, '') <> '') AS provinceCount,
      SUM(COALESCE(city, '') <> '') AS cityCount,
      SUM(COALESCE(district, '') <> '') AS districtCount,
      SUM(COALESCE(township, '') <> '') AS townshipCount,
      SUM(COALESCE(street, '') <> '') AS streetCount
      FROM ${this.tableName}
      WHERE ${conditions.join(" AND ")}`;
    const rows = await this.querySql(sql, params);
    return rows[0] || {};
  }

  /**
   * 查询点位归属（跨圈校验 + 可见范围过滤）
   * @param {string} mapId 点位ID
   * @param {string} circleId 圈子ID
   * @param {string} userId 当前用户ID
   * @param {*} connection 事务连接
   * @returns 点位或 null
   */
  async findPointForInteraction(mapId, circleId, userId = "", connection = null) {
    const visibility = this.getVisibilityClause(this.tableName, userId);
    const sql = `SELECT id, circleId, creator, longitude, latitude, province, city,
      district, township, street, formatted_address
      FROM ${this.tableName}
      WHERE id = ? AND circleId = ? AND isDelete = 0 AND ${visibility.sql}`;
    const rows = await this.querySql(
      sql,
      [mapId, circleId, ...visibility.params],
      connection
    );
    return rows[0] || null;
  }

  /**
   * 评论列表（时间线倒序，游标分页）
   * @param {*} options 查询参数
   * @returns 评论列表（多取一条用于判断 hasMore）
   */
  async listComments({ circleMapId, circleId, cursor, size }) {
    const conditions = ["c.circleMapId = ?", "c.circleId = ?", "c.isDelete = 0"];
    const params = [circleMapId, circleId];
    if (cursor) {
      conditions.push("(c.createdAt < ? OR (c.createdAt = ? AND c.id < ?))");
      params.push(cursor.createdAt, cursor.createdAt, cursor.id);
    }
    params.push(size);
    const sql = `SELECT c.id, c.circleMapId, c.userId, c.content, c.createdAt,
      c.isAnonymous, c.anonymousName,
      COALESCE(NULLIF(u.nickname, ''), u.username) AS userName, u.avatar AS userAvatar
      FROM map_point_comment c
      LEFT JOIN user u ON u.id = c.userId
      WHERE ${conditions.join(" AND ")}
      ORDER BY c.createdAt DESC, c.id DESC
      LIMIT ?`;
    return await this.querySql(sql, params);
  }

  /**
   * 创建评论
   * @param {*} data 评论数据
   * @param {*} connection 事务连接
   */
  async createComment(data, connection) {
    const sql = `INSERT INTO map_point_comment
      (id, circleId, circleMapId, userId, content, isAnonymous, anonymousName,
       createdAt, updatedAt, isDelete)
      VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), 0)`;
    return await this.executeSql(
      sql,
      [
        data.id,
        data.circleId,
        data.circleMapId,
        data.userId,
        data.content,
        data.isAnonymous,
        data.anonymousName,
      ],
      connection
    );
  }

  /**
   * 查询评论（含归属信息）
   * @param {string} id 评论ID
   * @returns 评论或 null
   */
  async findCommentById(id) {
    const rows = await this.querySql(
      `SELECT * FROM map_point_comment WHERE id = ? AND isDelete = 0`,
      [id]
    );
    return rows[0] || null;
  }

  /**
   * 逻辑删除评论
   * @param {string} id 评论ID
   * @returns 影响行数
   */
  async softDeleteComment(id) {
    const result = await this.executeSql(
      `UPDATE map_point_comment SET isDelete = 1, updatedAt = NOW() WHERE id = ? AND isDelete = 0`,
      [id]
    );
    return result.affectedRows;
  }

  /**
   * 统计点位有效评论数
   * @param {string} circleMapId 点位ID
   * @returns 评论数
   */
  async countComments(circleMapId) {
    const rows = await this.querySql(
      `SELECT COUNT(*) AS total FROM map_point_comment
        WHERE circleMapId = ? AND isDelete = 0`,
      [circleMapId]
    );
    return Number(rows[0]?.total || 0);
  }

  /**
   * 查询用户简要信息
   * @param {string} userId 用户ID
   * @returns 用户简要信息
   */
  async findUserBrief(userId) {
    const rows = await this.querySql(
      `SELECT id, COALESCE(NULLIF(nickname, ''), username) AS name, avatar
        FROM user WHERE id = ? AND isDelete = 0`,
      [userId]
    );
    return rows[0] || null;
  }

  /**
   * 查询单条反应（含已取消记录），事务内加行锁
   * @param {*} options 查询条件
   * @param {*} connection 事务连接
   * @returns 反应或 null
   */
  async findReactionForUpdate({ circleMapId, userId, type }, connection) {
    const sql = `SELECT * FROM map_point_reaction
      WHERE circleMapId = ? AND userId = ? AND type = ? FOR UPDATE`;
    const rows = await this.querySql(sql, [circleMapId, userId, type], connection);
    return rows[0] || null;
  }

  /**
   * 新增反应
   * @param {*} data 反应数据
   * @param {*} connection 事务连接
   */
  async insertReaction(data, connection) {
    const sql = `INSERT INTO map_point_reaction
      (id, circleId, circleMapId, userId, type, createdAt, updatedAt, isDelete)
      VALUES (?, ?, ?, ?, ?, NOW(), NOW(), 0)`;
    return await this.executeSql(
      sql,
      [data.id, data.circleId, data.circleMapId, data.userId, data.type],
      connection
    );
  }

  /**
   * 切换反应状态（复用原行，不新增）
   * @param {*} options 切换参数
   * @param {*} connection 事务连接
   */
  async setReactionDeleted({ id, isDelete }, connection) {
    const sql = `UPDATE map_point_reaction SET isDelete = ?, updatedAt = NOW() WHERE id = ?`;
    return await this.executeSql(sql, [isDelete, id], connection);
  }

  /**
   * 统计点位有效反应数
   * @param {*} options 统计条件
   * @param {*} connection 事务连接
   * @returns 数量
   */
  async countActiveReactions({ circleMapId, type }, connection = null) {
    const sql = `SELECT COUNT(*) AS total FROM map_point_reaction
      WHERE circleMapId = ? AND type = ? AND isDelete = 0`;
    const rows = await this.querySql(sql, [circleMapId, type], connection);
    return Number(rows[0]?.total || 0);
  }

  /**
   * 活动入图幂等 upsert（D3-3）
   * 唯一键 uk_source_uq(sourceUq) 保证“一个活动一个点”；
   * ON DUPLICATE KEY UPDATE id = id 不覆盖已有点位，affectedRows===0 即重放。
   * @param {*} act 活动点位数据
   * @param {*} connection 事务连接
   * @returns {{id: string, reused: boolean}}
   */
  async ensureActivityPoint(act, connection = null) {
    const sql = `INSERT INTO ${this.tableName}
      (id, circleId, creator, name, address, longitude, latitude, lat, lng,
       province, city, district, township, street, formatted_address, location_level,
       source, sourceId, geoStatus, geoRetry, geoUpdatedAt, isDelete, createdAt, updatedAt)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,NOW(),NOW())
      ON DUPLICATE KEY UPDATE id = id`;
    const result = await this.executeSql(
      sql,
      [
        act.id,
        act.circleId,
        act.creator,
        act.name || null,
        act.address || act.formatted_address || "",
        act.longitude,
        act.latitude,
        act.latitude,
        act.longitude,
        act.province || "",
        act.city || "",
        act.district || "",
        act.township || "",
        act.street || "",
        act.formatted_address || "",
        act.location_level || "city",
        "activity",
        act.sourceId,
        act.geoStatus ?? 0,
        act.geoRetry ?? 0,
        act.geoUpdatedAt || null,
      ],
      connection
    );

    const rows = await this.querySql(
      `SELECT id FROM ${this.tableName}
        WHERE source = 'activity' AND sourceId = ? AND isDelete = 0
        LIMIT 1`,
      [act.sourceId],
      connection
    );
    return { id: rows[0]?.id || null, reused: !!rows[0] && rows[0].id !== act.id };
  }

  /**
   * 查询活动已写入的地图点位ID（A19/A20 派生 mapPointId）
   * @param {*} activityId 活动ID
   */
  async findActivityPointId(activityId) {
    const rows = await this.querySql(
      `SELECT id FROM ${this.tableName}
        WHERE source = 'activity' AND sourceId = ? AND isDelete = 0
        LIMIT 1`,
      [activityId]
    );
    return rows[0]?.id || null;
  }

  /**
   * 逻辑删除活动对应的地图点位（删除活动时联动）
   * @param {*} activityId 活动ID
   * @param {*} connection 事务连接
   */
  async softDeleteActivityPoint(activityId, connection = null) {
    const sql = `UPDATE ${this.tableName}
      SET isDelete = 1, updatedAt = NOW()
      WHERE source = 'activity' AND sourceId = ? AND isDelete = 0`;
    return await this.executeSql(sql, [activityId], connection);
  }

  /**
   * 年度足迹报告聚合统计（D6-1）
   * 统计口径与各业务页面一致，并应用可见范围过滤（F8）
   * @param {*} options 查询参数
   * @param {string} options.circleId 圈子ID
   * @param {string} options.userId 当前用户ID
   * @param {string} options.startTime 年度起点（含）
   * @param {string} options.endTime 年度终点（不含）
   * @returns 6 项统计与代表照片
   */
  async getFootprintReportStats({ circleId, userId, startTime, endTime }) {
    const visibility = this.getVisibilityClause("cm", userId);
    const visParams = [...visibility.params];
    const cityExpression = `COALESCE(NULLIF(cm.city, ''), NULLIF(cm.province, ''), NULLIF(cm.address, ''))`;
    const [pointRows, photoRows, activityRows, storeRows, cityRows, monthRows, photos, storeList] =
      await Promise.all([
        this.querySql(
          `SELECT COUNT(*) AS pointCount
            FROM ${this.tableName} cm
            WHERE cm.circleId = ? AND cm.isDelete = 0
              AND cm.createdAt >= ? AND cm.createdAt < ? AND ${visibility.sql}`,
          [circleId, startTime, endTime, ...visParams]
        ),
        this.querySql(
          `SELECT COUNT(f.id) AS photoCount
            FROM ${this.fileModel.tableName} f
            JOIN ${this.tableName} cm ON cm.id = f.circleMapId
            WHERE cm.circleId = ? AND cm.isDelete = 0 AND f.isDelete = 0
              AND f.createdAt >= ? AND f.createdAt < ? AND ${visibility.sql}`,
          [circleId, startTime, endTime, ...visParams]
        ),
        this.querySql(
          `SELECT COUNT(*) AS activityCount
            FROM activity
            WHERE circleId = ? AND isDelete = 0
              AND startTime >= ? AND startTime < ?`,
          [circleId, startTime, endTime]
        ),
        this.querySql(
          `SELECT COUNT(*) AS storeCount
            FROM light_store s
            JOIN ${this.tableName} cm ON cm.id = s.circleMapId
            WHERE cm.circleId = ? AND cm.isDelete = 0
              AND s.isDelete = 0 AND s.status = 'collected'
              AND s.createdAt >= ? AND s.createdAt < ? AND ${visibility.sql}`,
          [circleId, startTime, endTime, ...visParams]
        ),
        this.querySql(
          `SELECT ${cityExpression} AS city, COUNT(*) AS c
            FROM ${this.tableName} cm
            WHERE cm.circleId = ? AND cm.isDelete = 0
              AND cm.createdAt >= ? AND cm.createdAt < ? AND ${visibility.sql}
            GROUP BY ${cityExpression}
            ORDER BY c DESC, city ASC
            LIMIT 1`,
          [circleId, startTime, endTime, ...visParams]
        ),
        this.querySql(
          `SELECT MONTH(cm.createdAt) AS month, COUNT(*) AS c
            FROM ${this.tableName} cm
            WHERE cm.circleId = ? AND cm.isDelete = 0
              AND cm.createdAt >= ? AND cm.createdAt < ? AND ${visibility.sql}
            GROUP BY MONTH(cm.createdAt)
            ORDER BY c DESC, month ASC
            LIMIT 1`,
          [circleId, startTime, endTime, ...visParams]
        ),
        this.querySql(
          `SELECT f.path, f.thumbPath, f.createdAt, cm.address
            FROM ${this.fileModel.tableName} f
            JOIN ${this.tableName} cm ON cm.id = f.circleMapId
            WHERE cm.circleId = ? AND cm.isDelete = 0 AND f.isDelete = 0
              AND f.createdAt >= ? AND f.createdAt < ? AND ${visibility.sql}
            ORDER BY f.createdAt DESC, f.id DESC
            LIMIT 9`,
          [circleId, startTime, endTime, ...visParams]
        ),
        this.querySql(
          `SELECT s.id, s.name, s.address, s.createdAt
            FROM light_store s
            JOIN ${this.tableName} cm ON cm.id = s.circleMapId
            WHERE cm.circleId = ? AND cm.isDelete = 0
              AND s.isDelete = 0 AND s.status = 'collected'
              AND s.createdAt >= ? AND s.createdAt < ? AND ${visibility.sql}
            ORDER BY s.createdAt DESC, s.id DESC
            LIMIT 20`,
          [circleId, startTime, endTime, ...visParams]
        ),
      ]);
    return {
      pointCount: Number(pointRows[0]?.pointCount || 0),
      photoCount: Number(photoRows[0]?.photoCount || 0),
      activityCount: Number(activityRows[0]?.activityCount || 0),
      storeCount: Number(storeRows[0]?.storeCount || 0),
      topCity: cityRows[0]?.city || "",
      topMonth: monthRows[0]?.month ? Number(monthRows[0].month) : null,
      photos,
      stores: storeList || [],
    };
  }

  /**
   * 批量统计圈内点位的照片/评论/想去数，并返回当前用户已想去点位
   * 约定：3 条聚合 + 1 条 reacted，禁止逐行子查询；统计仅计入当前用户可见点位
   * @param {*} options 查询参数
   * @returns {{photos: Array, comments: Array, wants: Array, reactedMapIds: string[]}} 统计结果
   */
  async getInteractionCounts({ circleId, userId }) {
    const visibility = this.getVisibilityClause("cm", userId);
    const [photos, comments, wants, reacted] = await Promise.all([
      this.querySql(
        `SELECT f.circleMapId, COUNT(*) AS c
          FROM ${this.fileModel.tableName} f
          JOIN ${this.tableName} cm ON cm.id = f.circleMapId
          WHERE cm.circleId = ? AND f.isDelete = 0 AND cm.isDelete = 0
            AND ${visibility.sql}
          GROUP BY f.circleMapId`,
        [circleId, ...visibility.params]
      ),
      this.querySql(
        `SELECT c.circleMapId, COUNT(*) AS c
          FROM map_point_comment c
          JOIN ${this.tableName} cm ON cm.id = c.circleMapId
          WHERE c.circleId = ? AND c.isDelete = 0 AND cm.isDelete = 0
            AND ${visibility.sql}
          GROUP BY c.circleMapId`,
        [circleId, ...visibility.params]
      ),
      this.querySql(
        `SELECT r.circleMapId, COUNT(*) AS c
          FROM map_point_reaction r
          JOIN ${this.tableName} cm ON cm.id = r.circleMapId
          WHERE r.circleId = ? AND r.type = 'want' AND r.isDelete = 0 AND cm.isDelete = 0
            AND ${visibility.sql}
          GROUP BY r.circleMapId`,
        [circleId, ...visibility.params]
      ),
      this.querySql(
        `SELECT r.circleMapId
          FROM map_point_reaction r
          JOIN ${this.tableName} cm ON cm.id = r.circleMapId
          WHERE r.userId = ? AND r.type = 'want' AND r.isDelete = 0 AND r.circleId = ?
            AND cm.isDelete = 0 AND ${visibility.sql}`,
        [userId, circleId, ...visibility.params]
      ),
    ]);
    return {
      photos,
      comments,
      wants,
      reactedMapIds: reacted.map(item => item.circleMapId),
    };
  }
}
export default CircleMapModel;
