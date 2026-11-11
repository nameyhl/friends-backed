import BaseModel from "../models/base.model.js";
import { buildPointVisibilityClause } from "../utils/visibility.js";

/**
 * 全局搜索数据访问层（D9-1）
 * 所有点位相关查询均先按圈子与可见范围过滤，再做关键词匹配，
 * 保证搜索结果条数不超过当前用户可见内容数。
 */
class SearchModel extends BaseModel {
  constructor() {
    super("circle_map");
  }

  /**
   * 关键词转 LIKE 参数，转义通配符，避免 %/_ 被当作模式
   * @param {string} keyword 搜索关键词
   * @returns {string} LIKE 参数
   */
  buildLikeParam(keyword) {
    const escaped = String(keyword).replace(/[\\%_]/g, char => `\\${char}`);
    return `%${escaped}%`;
  }

  /**
   * 搜索地点：名称或描述命中
   * @param {object} options 查询参数
   * @param {string} options.circleId 圈子ID
   * @param {string} options.userId 当前用户ID
   * @param {string} options.keyword 关键词
   * @param {number} options.limit 每类上限
   * @returns {Promise<Array>} 地点列表
   */
  async searchPoints({ circleId, userId, keyword, limit = 50 }) {
    const like = this.buildLikeParam(keyword);
    const visibility = buildPointVisibilityClause("cm", userId);
    const sql = `SELECT cm.id, cm.name, cm.address, cm.description,
        cm.latitude, cm.longitude, cm.lng, cm.lat, cm.createdAt
      FROM circle_map cm
      WHERE cm.circleId = ? AND cm.isDelete = 0
        AND (COALESCE(cm.name, '') LIKE ? OR COALESCE(cm.description, '') LIKE ?)
        AND ${visibility.sql}
      ORDER BY cm.createdAt DESC, cm.id DESC
      LIMIT ?`;
    return await this.querySql(sql, [
      circleId,
      like,
      like,
      ...visibility.params,
      limit,
    ]);
  }

  /**
   * 搜索照片：描述命中，归属点位需在可见范围内
   * @param {object} options 查询参数
   * @returns {Promise<Array>} 照片列表
   */
  async searchPhotos({ circleId, userId, keyword, limit = 50 }) {
    const like = this.buildLikeParam(keyword);
    const visibility = buildPointVisibilityClause("cm", userId);
    const sql = `SELECT f.id, f.circleMapId, f.path, f.thumbPath, f.description, f.createdAt,
        cm.name AS pointName, cm.address AS pointAddress
      FROM files f
      INNER JOIN circle_map cm ON cm.id = f.circleMapId
      WHERE cm.circleId = ? AND cm.isDelete = 0 AND f.isDelete = 0
        AND COALESCE(f.description, '') LIKE ?
        AND ${visibility.sql}
      ORDER BY f.createdAt DESC, f.id DESC
      LIMIT ?`;
    return await this.querySql(sql, [
      circleId,
      like,
      ...visibility.params,
      limit,
    ]);
  }

  /**
   * 搜索店铺：店铺名命中，归属点位需在可见范围内
   * @param {object} options 查询参数
   * @returns {Promise<Array>} 店铺列表
   */
  async searchStores({ circleId, userId, keyword, limit = 50 }) {
    const like = this.buildLikeParam(keyword);
    const visibility = buildPointVisibilityClause("cm", userId);
    const sql = `SELECT s.id, s.name, s.address, s.location, s.comment, s.circleMapId, s.createdAt,
        cm.name AS pointName, cm.address AS pointAddress
      FROM light_store s
      INNER JOIN circle_map cm ON cm.id = s.circleMapId
      WHERE cm.circleId = ? AND cm.isDelete = 0 AND s.isDelete = 0
        AND s.status = 'collected'
        AND COALESCE(s.name, '') LIKE ?
        AND ${visibility.sql}
      ORDER BY s.createdAt DESC, s.id DESC
      LIMIT ?`;
    return await this.querySql(sql, [
      circleId,
      like,
      ...visibility.params,
      limit,
    ]);
  }

  /**
   * 搜索活动：活动名命中
   * @param {object} options 查询参数
   * @returns {Promise<Array>} 活动列表
   */
  async searchActivities({ circleId, keyword, limit = 50 }) {
    const like = this.buildLikeParam(keyword);
    const sql = `SELECT a.id, a.name, a.location, a.startTime, a.endTime,
        a.type, a.cover, a.createdAt
      FROM activity a
      WHERE a.circleId = ? AND a.isDelete = 0
        AND COALESCE(a.name, '') LIKE ?
      ORDER BY a.createdAt DESC, a.id DESC
      LIMIT ?`;
    return await this.querySql(sql, [circleId, like, limit]);
  }

  /**
   * 搜索成员：用户名或昵称命中
   * @param {object} options 查询参数
   * @returns {Promise<Array>} 成员列表
   */
  async searchMembers({ circleId, keyword, limit = 50 }) {
    const like = this.buildLikeParam(keyword);
    const sql = `SELECT u.id, u.username, u.nickname, u.avatar, uc.createdAt
      FROM user_circle uc
      INNER JOIN user u ON u.id = uc.userId
      WHERE uc.circleId = ? AND uc.isDelete = 0 AND u.isDelete = 0
        AND (COALESCE(u.username, '') LIKE ? OR COALESCE(u.nickname, '') LIKE ?)
      ORDER BY uc.createdAt ASC, u.id ASC
      LIMIT ?`;
    return await this.querySql(sql, [circleId, like, like, limit]);
  }
}

export default SearchModel;
