import NotificationModel from "../dao/notification.dao.js";
import BaseModel from "../models/base.model.js";
import BizError, { BIZ } from "../configs/errors.js";
import LoggerConfig from "../configs/logger.config.js";
import { decodeCursor, encodeCursor } from "../utils/cursor.js";
import { formatTime } from "../utils/index.js";

const logger = new LoggerConfig();

const TYPES = [
  "comment",
  "want",
  "activity_invite",
  "activity_status",
  "circle_join",
  "system",
];
const TARGET_TYPES = ["activity", "circleMap", "circle", "none"];
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const DEDUPE_WINDOW_MINUTES = 24 * 60;

/**
 * 生成时间窗幂等键：同一时间窗内同类型/同收件人/同触发者/同目标只落一条
 * @param {*} payload 消息内容
 * @param {number} windowMinutes 时间窗（分钟）
 * @returns {string} dedupeKey
 */
export function dedupeKeyFor(payload, windowMinutes = DEDUPE_WINDOW_MINUTES) {
  const bucket = Math.floor(Date.now() / (windowMinutes * 60 * 1000));
  return [
    payload.type,
    payload.circleId,
    payload.userId,
    payload.actorId || "",
    payload.targetType || "none",
    payload.targetId || "",
    bucket,
  ].join(":");
}

class NotificationService {
  constructor() {
    this.notificationModel = new NotificationModel();
  }

  /**
   * 归一化并校验消息字段
   * @param {*} payload 消息内容
   * @returns 可写入的消息字段
   */
  normalize(payload = {}) {
    if (!payload.circleId) {
      throw new BizError(BIZ.VALIDATION, "消息缺少 circleId");
    }
    if (!payload.userId) {
      throw new BizError(BIZ.VALIDATION, "消息缺少接收人");
    }
    if (!TYPES.includes(payload.type)) {
      throw new BizError(BIZ.VALIDATION, "消息类型不合法");
    }
    const title = String(payload.title || "").trim();
    if (!title) {
      throw new BizError(BIZ.VALIDATION, "消息标题不能为空");
    }
    return {
      circleId: String(payload.circleId),
      userId: String(payload.userId),
      actorId: payload.actorId || null,
      type: payload.type,
      title: title.slice(0, 200),
      content: String(payload.content || "").slice(0, 500),
      targetType: TARGET_TYPES.includes(payload.targetType)
        ? payload.targetType
        : "none",
      targetId: payload.targetId ? String(payload.targetId) : "",
      // 去重键必须写 NULL（唯一索引对 NULL 不去重），不能写空串
      dedupeKey: payload.dedupeKey || null,
      id: BaseModel.generateId(),
    };
  }

  /**
   * 写入消息；默认失败降级（只记日志不阻断业务）
   * NOTIFY_FAIL_SOFT=false → 写入失败直接抛错
   * @param {*} payload 消息内容
   * @param {*} connection 事务连接（可选，与业务同事务）
   * @returns 写入的消息或 null
   */
  async write(payload, connection = null) {
    const data = this.normalize(payload);
    try {
      await this.notificationModel.insert(data, connection);
      return data;
    } catch (error) {
      if (error?.errno === 1062) return null;
      if (process.env.NOTIFY_FAIL_SOFT === "false") throw error;
      logger.logError(`消息写入失败 type=${data.type} userId=${data.userId}: ${error.message}`);
      return null;
    }
  }

  /**
   * 消息列表（时间线倒序 + 游标）
   * @param {*} options 查询参数
   * @returns 列表与分页信息
   */
  async list({ userId, circleId, type, cursor, size }) {
    if (type && !TYPES.includes(type)) {
      throw new BizError(BIZ.VALIDATION, "消息类型不合法");
    }
    const pageSize = Math.min(
      Math.max(Number.parseInt(size, 10) || DEFAULT_PAGE_SIZE, 1),
      MAX_PAGE_SIZE
    );
    const decodedCursor = decodeCursor(cursor);
    const rows = await this.notificationModel.listByUser({
      userId,
      circleId,
      type,
      cursor: decodedCursor,
      size: pageSize + 1,
    });
    const hasMore = rows.length > pageSize;
    const pageRows = rows.slice(0, pageSize);
    const list = pageRows.map(item => ({
      id: item.id,
      circleId: item.circleId,
      type: item.type,
      title: item.title,
      content: item.content,
      actorId: item.actorId || "",
      actorName: item.actorName || "",
      actorAvatar: item.actorAvatar || "",
      targetType: item.targetType,
      targetId: item.targetId,
      isRead: Number(item.isRead),
      readAt: item.readAt ? formatTime(item.readAt) : null,
      createdAt: formatTime(item.createdAt),
    }));
    const last = pageRows[pageRows.length - 1];
    return {
      list,
      hasMore,
      nextCursor:
        hasMore && last ? encodeCursor(formatTime(last.createdAt), last.id) : "",
    };
  }

  /**
   * 当前圈子未读数（含全类型分布）
   * @param {*} options 查询条件
   * @returns 未读数与 byType（始终包含全部 6 个类型）
   */
  async unreadCount({ userId, circleId, type }) {
    if (type && !TYPES.includes(type)) {
      throw new BizError(BIZ.VALIDATION, "消息类型不合法");
    }
    const rows = await this.notificationModel.countUnreadByType({
      userId,
      circleId,
    });
    const byType = {};
    TYPES.forEach(item => {
      byType[item] = 0;
    });
    rows.forEach(item => {
      byType[item.type] = item.total;
    });
    const count = type
      ? byType[type]
      : TYPES.reduce((sum, item) => sum + byType[item], 0);
    return { count, byType };
  }

  /**
   * 标记单条已读
   * @param {*} options 消息与用户
   * @returns 剩余未读数
   */
  async read({ id, userId, circleId }) {
    if (!id) {
      throw new BizError(BIZ.VALIDATION, "消息 id 不能为空");
    }
    const notification = await this.notificationModel.findOwned({
      id,
      userId,
      circleId,
    });
    if (!notification) {
      throw new BizError(BIZ.NOT_FOUND, "消息不存在");
    }
    if (!Number(notification.isRead)) {
      await this.notificationModel.markRead({ id, userId, circleId });
    }
    const count = await this.notificationModel.countUnread({ userId, circleId });
    return { count };
  }

  /**
   * 全部标记已读
   * @param {*} options 查询条件
   * @returns 剩余未读数与本次更新数
   */
  async readAll({ userId, circleId, type }) {
    if (type && !TYPES.includes(type)) {
      throw new BizError(BIZ.VALIDATION, "消息类型不合法");
    }
    const updated = await this.notificationModel.markAllRead({
      userId,
      circleId,
      type,
    });
    const count = await this.notificationModel.countUnread({ userId, circleId });
    return { count, updated };
  }

  /**
   * 跨圈未读汇总（角标）
   * @param {string} userId 用户ID
   * @returns 各圈子未读计数数组
   */
  async unreadSummary(userId) {
    return await this.notificationModel.unreadSummary(userId);
  }
}

export default NotificationService;
