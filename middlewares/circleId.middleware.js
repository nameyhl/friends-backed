import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
import { BIZ } from "../configs/bizCode.js";
import db from "../configs/db.config.js";

const logger = new LoggerConfig();

/**
 * 圈子守卫灰度开关：
 * - strict（默认）：校验失败直接拦截
 * - warn：只打日志不拦截，用于上线观察期
 * - off：完全关闭校验（等价旧行为，仅开发排查用）
 */
function getGuardMode() {
  const mode = (process.env.CIRCLE_GUARD || "strict").toLowerCase();
  return ["strict", "warn", "off"].includes(mode) ? mode : "strict";
}

/**
 * 圈子ID中间件
 * 从请求头 x-circle-id 中获取圈子ID，并确认当前用户属于该圈子。
 */
class CircleIdMiddleware {
  constructor() {
    this.require = this.require.bind(this);
    this.optional = this.optional.bind(this);
  }

  async require(req, res, next) {
    const circleId = req.headers["x-circle-id"];
    const userId = req.user?.id;
    if (!circleId) {
      return new Response(res).fail(BIZ.MISSING_CIRCLE_ID);
    }
    if (!userId) {
      return new Response(res).unauthorized("未登录");
    }

    const mode = getGuardMode();
    if (mode === "off") {
      req.circleId = circleId;
      req.circleRole = "member";
      return next();
    }

    try {
      const circle = await db.getOne(
        `SELECT id, creator FROM circle WHERE id = ? AND isDelete = 0`,
        [circleId]
      );

      if (!circle) {
        logger.logWarn(
          `[${req.id}] 圈子不存在 userId=${userId} circleId=${circleId} ${req.method} ${req.originalUrl}`
        );
        if (mode === "warn") {
          req.circleId = circleId;
          req.circleRole = "member";
          return next();
        }
        return new Response(res).fail(BIZ.CIRCLE_NOT_FOUND);
      }

      // 圈主判定以 circle.creator 为准（存量存在 creator 的 user_circle 记录被软删的情况）
      // 管理员角色实时读 user_circle.role，角色变更无需重新登录即可生效
      let role = circle.creator === userId ? "owner" : "member";
      let allowed = circle.creator === userId;
      if (!allowed) {
        const member = await db.getOne(
          `SELECT id, role FROM user_circle WHERE circleId = ? AND userId = ? AND isDelete = 0`,
          [circleId, userId]
        );
        allowed = !!member;
        if (allowed && member.role === "admin") {
          role = "admin";
        }
      }

      if (!allowed) {
        logger.logWarn(
          `[${req.id}] 非圈子成员 userId=${userId} circleId=${circleId} ${req.method} ${req.originalUrl}`
        );
        if (mode === "warn") {
          req.circleId = circleId;
          req.circleRole = "member";
          return next();
        }
        return new Response(res).fail(BIZ.CIRCLE_NOT_MEMBER);
      }

      req.circleId = circleId;
      req.circleRole = role;
      next();
    } catch (error) {
      return new Response(res).error("圈子权限校验失败");
    }
  }

  optional(req, res, next) {
    req.circleId = req.headers["x-circle-id"] || null;
    next();
  }
}

export default CircleIdMiddleware;
