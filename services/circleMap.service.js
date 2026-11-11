import CircleMapModel from "../dao/circleMap.dao.js";
import AmapService from "./amap.service.js";
import NotificationService, { dedupeKeyFor } from "./notification.service.js";
import LoggerConfig from "../configs/logger.config.js";
import BizError, { BIZ } from "../configs/errors.js";
import { isCircleAdmin } from "../utils/role.js";
import BaseModel from "../models/base.model.js";
import { decodeCursor, encodeCursor } from "../utils/cursor.js";
import { formatTime } from "../utils/index.js";
import { v4 as uuidv4 } from "uuid";
import { deleteFilesByCircleMapId } from "../utils/file.js";
import { buildFootprintPoster } from "../utils/poster.js";
const logger = new LoggerConfig();

const DEFAULT_COMMENT_PAGE_SIZE = 20;
const MAX_COMMENT_PAGE_SIZE = 50;
const COMMENT_MAX_LENGTH = 200;
const ANONYMOUS_NAME_MAX_LENGTH = 20;
const REACTION_TYPES = ["want", "like"];
const VISIBILITY_TYPES = ["circle", "self", "custom"];
const MAX_VISIBLE_USERS = 50;

class CircleMapService {
  constructor() {
    this.circleMapModel = new CircleMapModel();
    this.amapService = new AmapService();
    this.notificationService = new NotificationService();
  }

  /**
   * 创建地点（F8：支持可见范围，指定成员写入授权表）
   * @param {*} circleMap 地点数据（含 creator、visibility、visibleUserIds）
   * @returns 创建后的地点
   */
  async createCircleMap(circleMap) {
    try {
      const { visibleUserIds: rawVisibleUserIds, ...pointData } = circleMap;
      const visibility = VISIBILITY_TYPES.includes(pointData.visibility)
        ? pointData.visibility
        : "circle";
      const visibleUserIds = this.normalizeVisibleUserIds(
        rawVisibleUserIds,
        pointData.creator,
        visibility
      );
      pointData.visibility = visibility;
      pointData.id = uuidv4();
      try {
        const persistedFields = await this.resolveAddressFields(
          pointData.longitude,
          pointData.latitude
        );
        Object.assign(pointData, persistedFields);
      } catch (error) {
        logger.logError(`地图逆地理编码失败: ${error.message}`);
      }
      await this.circleMapModel.transaction(async connection => {
        await this.circleMapModel.createCircleMap(pointData, connection);
        if (visibility === "custom") {
          await this.circleMapModel.replaceVisibilityUsers(
            pointData.id,
            visibleUserIds,
            connection
          );
        }
      });
      return { ...pointData, visibleUserIds };
    } catch (error) {
      throw error;
    }
  }

  /**
   * 规范化指定成员可见列表
   * @param {Array} rawVisibleUserIds 原始成员ID列表
   * @param {string} creator 创建者ID
   * @param {string} visibility 可见范围
   * @returns 去重后的成员ID列表
   */
  normalizeVisibleUserIds(rawVisibleUserIds, creator, visibility) {
    const list = Array.isArray(rawVisibleUserIds) ? rawVisibleUserIds : [];
    const userIds = [
      ...new Set(list.map(id => String(id ?? "").trim()).filter(Boolean)),
    ].filter(id => id !== creator);
    if (visibility === "custom" && userIds.length === 0) {
      throw new BizError(BIZ.VALIDATION, "请选择可见成员");
    }
    if (userIds.length > MAX_VISIBLE_USERS) {
      throw new BizError(BIZ.VALIDATION, `指定成员最多 ${MAX_VISIBLE_USERS} 人`);
    }
    return userIds;
  }

  /**
   * 逆地理编码并返回可持久化的地址字段（不含 adcode）
   * @param {*} longitude 经度
   * @param {*} latitude 纬度
   * @param {number} maxRetries 失败重试次数
   * @returns 地址字段
   */
  async resolveAddressFields(longitude, latitude, maxRetries = 0) {
    const lng = Number(longitude);
    const lat = Number(latitude);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      throw new Error("经纬度无效，无法解析地址");
    }
    let lastError = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const geocode = await this.amapService.reverseGeocode(`${lng},${lat}`);
        const normalized = this.amapService.normalizeReverseGeocode(geocode);
        const { adcode, ...persistedFields } = normalized;
        return persistedFields;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  }

  /**
   * 批量回填存量点位的地址字段
   * @param {*} options 回填参数
   * @param {string} options.circleId 仅回填指定圈子（可选）
   * @param {number} options.batchSize 单批数量
   * @param {number} options.maxRetries 单条失败重试次数
   * @param {number} options.maxBatches 最大批次数（防止无限执行）
   * @param {boolean} options.dryRun 仅解析不写库
   * @returns 回填统计
   */
  async backfillCircleMapAddresses({
    circleId,
    batchSize = 50,
    maxRetries = 2,
    maxBatches = 200,
    dryRun = false,
  } = {}) {
    if (!Number.isFinite(Number(batchSize)) || Number(batchSize) <= 0) {
      throw new Error("batchSize 参数无效");
    }
    const limit = Number(batchSize);
    const stats = { scanned: 0, updated: 0, failed: 0, batches: 0, errors: [] };
    let afterId = "";
    while (stats.batches < maxBatches) {
      const points = await this.circleMapModel.getPointsNeedingAddressBackfill({
        circleId,
        limit,
        afterId,
      });
      if (!points || points.length === 0) break;
      stats.batches += 1;
      afterId = points[points.length - 1].id;
      for (const point of points) {
        stats.scanned += 1;
        try {
          const addressFields = await this.resolveAddressFields(
            point.longitude,
            point.latitude,
            Number(maxRetries) || 0
          );
          if (dryRun) continue;
          await this.circleMapModel.updateAddressById(point.id, addressFields);
          stats.updated += 1;
        } catch (error) {
          stats.failed += 1;
          stats.errors.push({ id: point.id, message: error.message });
          logger.logError(`地址回填失败 id: ${point.id}, error: ${error.message}`);
        }
      }
    }
    return stats;
  }

  /**
   * 统计地址层级填充率（M0 闸口⑤）
   * @param {*} options 统计参数
   * @param {string} options.circleId 仅统计指定圈子（可选）
   * @returns 各层级非空条数与填充率（百分比，保留两位小数）
   */
  async getAddressFillStats({ circleId } = {}) {
    const row = await this.circleMapModel.getAddressFillStats(circleId);
    const total = Number(row.total || 0);
    const count = (key) => Number(row[key] || 0);
    const township = count("townshipCount");
    return {
      total,
      province: count("provinceCount"),
      city: count("cityCount"),
      district: count("districtCount"),
      township,
      street: count("streetCount"),
      townshipRate: total ? Number(((township / total) * 100).toFixed(2)) : 0,
    };
  }

  /**
   * 地图聚合（按当前用户可见范围过滤）
   * @param {string} circleId 圈子ID
   * @param {string} userId 当前用户ID
   * @returns 城市/街道聚合列表
   */
  async getCircleMapAggregate(circleId, userId) {
    return await this.circleMapModel.getCircleMapAggregateByCircleId(circleId, userId);
  }

  /**
   * 首屏点位列表：一次带回照片/评论/想去计数与当前用户 reacted
   * @param {string} circleId 圈子ID
   * @param {string} userId 当前用户ID
   * @returns 点位数组
   */
  async getCircleMapPoints(circleId, userId) {
    const points = await this.circleMapModel.getCircleMapPointsByCircleId(
      circleId,
      userId
    );
    if (!userId) {
      return points.map(point => ({
        ...point,
        photoCount: 0,
        commentCount: 0,
        wantCount: 0,
        reacted: 0,
      }));
    }
    const interactions = await this.circleMapModel.getInteractionCounts({
      circleId,
      userId,
    });
    const toMap = rows => new Map(rows.map(item => [item.circleMapId, Number(item.c)]));
    const photoMap = toMap(interactions.photos);
    const commentMap = toMap(interactions.comments);
    const wantMap = toMap(interactions.wants);
    const reactedSet = new Set(interactions.reactedMapIds);
    return points.map(point => ({
      ...point,
      photoCount: photoMap.get(point.id) || 0,
      commentCount: commentMap.get(point.id) || 0,
      wantCount: wantMap.get(point.id) || 0,
      reacted: reactedSet.has(point.id) ? 1 : 0,
    }));
  }

  /**
   * 校验点位属于当前圈子且对当前用户可见
   * @param {string} mapId 点位ID
   * @param {string} circleId 圈子ID
   * @param {string} userId 当前用户ID
   * @returns 点位
   */
  async assertPointInCircle(mapId, circleId, userId) {
    const point = await this.circleMapModel.findPointForInteraction(
      mapId,
      circleId,
      userId
    );
    if (!point) {
      throw new BizError(BIZ.POINT_NOT_FOUND);
    }
    return point;
  }

  /**
   * 评论列表（游标分页）
   * @param {*} options 查询参数
   * @returns 评论列表与分页信息
   */
  async getComments({ mapId, circleId, userId, role, cursor, size }) {
    await this.assertPointInCircle(mapId, circleId, userId);
    const pageSize = Math.min(
      Math.max(Number.parseInt(size, 10) || DEFAULT_COMMENT_PAGE_SIZE, 1),
      MAX_COMMENT_PAGE_SIZE
    );
    const rows = await this.circleMapModel.listComments({
      circleMapId: mapId,
      circleId,
      cursor: decodeCursor(cursor),
      size: pageSize + 1,
    });
    const hasMore = rows.length > pageSize;
    const pageRows = rows.slice(0, pageSize);
    const list = pageRows.map(item => {
      const isAnonymous = Number(item.isAnonymous) === 1;
      return {
        id: item.id,
        circleMapId: item.circleMapId,
        // 匿名评论不向其他成员暴露真实评论人
        userId: isAnonymous ? "" : item.userId,
        userName: isAnonymous ? item.anonymousName || "匿名好友" : item.userName || "",
        userAvatar: isAnonymous ? "" : item.userAvatar || "",
        isAnonymous: isAnonymous ? 1 : 0,
        content: item.content,
        createdAt: formatTime(item.createdAt),
        isMine: item.userId === userId ? 1 : 0,
        canDelete: item.userId === userId || isCircleAdmin(role) ? 1 : 0,
      };
    });
    const last = pageRows[pageRows.length - 1];
    return {
      list,
      hasMore,
      nextCursor:
        hasMore && last ? encodeCursor(formatTime(last.createdAt), last.id) : "",
    };
  }

  /**
   * 新增评论；非本人点位时同事务写入消息
   * @param {*} options 评论参数
   * @returns 新评论与最新评论数
   */
  async addComment({ mapId, circleId, userId, content, isAnonymous, anonymousName }) {
    const text = String(content ?? "").trim();
    if (!text) {
      throw new BizError(BIZ.VALIDATION, "评论内容不能为空");
    }
    if ([...text].length > COMMENT_MAX_LENGTH) {
      throw new BizError(BIZ.CONTENT_TOO_LONG, "评论最多 200 字");
    }
    const anonymous =
      isAnonymous === true || isAnonymous === 1 || isAnonymous === "1";
    const anonymousText = String(anonymousName ?? "").trim();
    if (anonymous && !anonymousText) {
      throw new BizError(BIZ.VALIDATION, "请填写匿名名称");
    }
    if ([...anonymousText].length > ANONYMOUS_NAME_MAX_LENGTH) {
      throw new BizError(BIZ.VALIDATION, "匿名名称最多 20 字");
    }
    const point = await this.assertPointInCircle(mapId, circleId, userId);
    const user = await this.circleMapModel.findUserBrief(userId);
    const commentId = BaseModel.generateId();
    await this.circleMapModel.transaction(async connection => {
      await this.circleMapModel.createComment(
        {
          id: commentId,
          circleId,
          circleMapId: mapId,
          userId,
          content: text,
          isAnonymous: anonymous ? 1 : 0,
          anonymousName: anonymous ? anonymousText : null,
        },
        connection
      );
      if (point.creator && point.creator !== userId) {
        await this.notificationService.write(
          {
            circleId,
            userId: point.creator,
            // 匿名评论不把评论人身份写入消息
            actorId: anonymous ? null : userId,
            type: "comment",
            title: `${(anonymous ? anonymousText : user?.name) || "有人"} 评论了你的地点`,
            content: text.slice(0, 50),
            targetType: "circleMap",
            targetId: mapId,
          },
          connection
        );
      }
    });
    const commentCount = await this.circleMapModel.countComments(mapId);
    return {
      comment: {
        id: commentId,
        circleMapId: mapId,
        userId,
        userName: anonymous ? anonymousText : user?.name || "",
        userAvatar: anonymous ? "" : user?.avatar || "",
        isAnonymous: anonymous ? 1 : 0,
        content: text,
        createdAt: formatTime(new Date()),
        isMine: 1,
        canDelete: 1,
      },
      commentCount,
    };
  }

  /**
   * 删除评论（作者本人或圈主）
   * @param {*} options 删除参数
   * @returns 剩余评论数
   */
  async deleteComment({ commentId, circleId, userId, role }) {
    const comment = await this.circleMapModel.findCommentById(commentId);
    // 跨圈删除按不存在处理，避免探测
    if (!comment || comment.circleId !== circleId) {
      throw new BizError(BIZ.NOT_FOUND, "评论不存在");
    }
    if (comment.userId !== userId && !isCircleAdmin(role)) {
      throw new BizError(BIZ.NOT_OWNER, "只能删除自己的评论");
    }
    const affectedRows = await this.circleMapModel.softDeleteComment(commentId);
    if (!affectedRows) {
      throw new BizError(BIZ.NOT_FOUND, "评论不存在");
    }
    const commentCount = await this.circleMapModel.countComments(comment.circleMapId);
    return { commentCount };
  }

  /**
   * 切换想去/点赞；想去激活时给点位创建者写消息（24h 去重）
   * @param {*} options 切换参数
   * @returns 当前状态与该类型总数
   */
  async toggleReaction({ mapId, circleId, userId, type }) {
    if (!REACTION_TYPES.includes(type)) {
      throw new BizError(BIZ.VALIDATION, "反应类型不合法");
    }
    const point = await this.assertPointInCircle(mapId, circleId, userId);
    const user = type === "want" ? await this.circleMapModel.findUserBrief(userId) : null;
    const result = await this.circleMapModel.transaction(async connection => {
      const existing = await this.circleMapModel.findReactionForUpdate(
        { circleMapId: mapId, userId, type },
        connection
      );
      let isActive;
      if (existing) {
        // 已有记录：isDelete=0 → 取消；isDelete=1 → 恢复
        isActive = Number(existing.isDelete) === 1;
        await this.circleMapModel.setReactionDeleted(
          { id: existing.id, isDelete: isActive ? 0 : 1 },
          connection
        );
      } else {
        await this.circleMapModel.insertReaction(
          {
            id: BaseModel.generateId(),
            circleId,
            circleMapId: mapId,
            userId,
            type,
          },
          connection
        );
        isActive = true;
      }
      const count = await this.circleMapModel.countActiveReactions(
        { circleMapId: mapId, type },
        connection
      );
      if (type === "want" && isActive && point.creator && point.creator !== userId) {
        await this.notificationService.write(
          {
            circleId,
            userId: point.creator,
            actorId: userId,
            type: "want",
            title: `${user?.name || "有人"} 想去你的地点`,
            content: point.formatted_address || point.street || "你分享的地点",
            targetType: "circleMap",
            targetId: mapId,
            dedupeKey: dedupeKeyFor(
              {
                type: "want",
                circleId,
                userId: point.creator,
                actorId: userId,
                targetType: "circleMap",
                targetId: mapId,
              },
              24 * 60
            ),
          },
          connection
        );
      }
      return { reacted: isActive ? 1 : 0, count };
    });
    return result;
  }

  async getAllCircleMaps() {
    try {
      return await this.circleMapModel.getAllCircleMaps();
    } catch (error) {
      throw error;
    }
  }

  /**
   * 地图点位详情（按当前用户可见范围过滤）
   * @param {string} id 圈子ID
   * @param {string} userId 当前用户ID
   * @returns 可见点位列表
   */
  async getCircleMapById(id, userId) {
    try {
      return await this.circleMapModel.findById(id, userId);
    } catch (error) {
      throw error;
    }
  }

  /**
   * 年度足迹报告（D6-1）：6 项统计 + 代表照片
   * @param {*} options 查询参数
   * @param {string} options.circleId 圈子ID
   * @param {string} options.userId 当前用户ID
   * @param {number} options.year 年份（缺省当年）
   * @returns 足迹报告
   */
  async getFootprintReport({ circleId, userId, year }) {
    const nowYear = new Date().getFullYear();
    const reportYear = Number.parseInt(year, 10);
    if (year !== undefined && year !== null && year !== "") {
      if (
        !Number.isInteger(reportYear) ||
        reportYear < 2000 ||
        reportYear > nowYear
      ) {
        throw new BizError(BIZ.VALIDATION, "年份不合法");
      }
    }
    const targetYear = Number.isInteger(reportYear) ? reportYear : nowYear;
    const startTime = `${targetYear}-01-01 00:00:00`;
    const endTime = `${targetYear + 1}-01-01 00:00:00`;
    const stats = await this.circleMapModel.getFootprintReportStats({
      circleId,
      userId,
      startTime,
      endTime,
    });
    return {
      year: targetYear,
      pointCount: stats.pointCount,
      photoCount: stats.photoCount,
      activityCount: stats.activityCount,
      storeCount: stats.storeCount,
      topCity: stats.topCity,
      topMonth: stats.topMonth,
      photos: (stats.photos || []).map(item => ({
        path: item.path || "",
        thumbPath: item.thumbPath || "",
        createdAt: formatTime(item.createdAt),
        address: item.address || "",
      })),
      stores: (stats.stores || []).map(item => ({
        id: item.id,
        name: item.name || "",
        address: item.address || "",
        createdAt: formatTime(item.createdAt),
      })),
    };
  }

  /**
   * 年度足迹报告长图（D6-2）：后端 Canvas 渲染，前端只负责展示与下载
   * @param {*} options 圈子、用户与年份
   * @returns 图片 Data URL 与宽高
   */
  async getFootprintPoster({ circleId, userId, year }) {
    const report = await this.getFootprintReport({ circleId, userId, year });
    const { buffer, width, height } = await buildFootprintPoster(report);
    return {
      image: `data:image/png;base64,${buffer.toString("base64")}`,
      width,
      height,
    };
  }

  async deleteCircleMap(id, circleId) {
    try {
      // 校验该地点是否存在且属于当前圈子，避免跨圈子删除
      const records = await this.circleMapModel.findByMapIdAndCircleId(
        id,
        circleId
      );
      if (!records || records.length === 0) {
        throw new Error("该地点不存在或不属于当前圈子");
      }

      const mapId = await this.circleMapModel.deleteCircleMap(id, circleId);

      try {
        await deleteFilesByCircleMapId(mapId);
      } catch (error) {
        logger.error(
          `删除地图文件失败，circleMapId: ${mapId}, error: ${error.message}`
        );
      }

      return null;
    } catch (error) {
      throw error;
    }
  }
}

export default CircleMapService;