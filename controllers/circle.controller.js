import CircleService from "../services/circle.service.js";
import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
import { isBizError } from "../configs/errors.js";
import { BIZ } from "../configs/bizCode.js";
const logger = new LoggerConfig();

/**
 * 圈子控制器
 */
class CircleController {
  constructor() {
    this.circleService = new CircleService();
  }

  /**
   * 统一错误响应：业务异常按错误码返回，其余按 500
   * @param {*} res 响应对象
   * @param {*} error 错误对象
   */
  handleError(res, error) {
    if (isBizError(error)) {
      return new Response(res).fail(error.bizCode, error.message, error.data);
    }
    logger.logError(error.message);
    return new Response(res).error(error.message);
  }

  /**
   * 解析目标圈子ID（管理端可通过 body/query 指定，默认取请求头）
   * @param {*} req 请求对象
   */
  resolveCircleId(req) {
    return (
      req.body?.circleId ||
      req.query?.circleId ||
      req.headers["x-circle-id"] ||
      req.circleId
    );
  }
  /**
   * 创建圈子
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 创建的圈子对象
   */
  async createCircle(req, res) {
    try {
      const circle = await this.circleService.createCircle(req.body);
      // 成功响应
      new Response(res).success(null);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 获取所有圈子
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 圈子数组
   */
  async getAllCircles(req, res) {
    try {
      const circles = await this.circleService.getAllCircles(req);
      // 成功响应
      new Response(res).success(circles);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 删除圈子
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 删除的圈子对象
   */
  async deleteCircle(req, res) {
    try {
      await this.circleService.deleteCircle(req.params.id);
      // 成功响应
      new Response(res).success(null);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
  /**
   * 通过userId获取用户创建的圈子
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 用户创建的圈子数组
   */
  async getCirclesByUserId(req, res) {
    try {
      const circles = await this.circleService.getCirclesByUserId(
        req.params.userId
      );
      // 成功响应
      new Response(res).success(circles);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
  /**
   * 通过circleId获取圈子下所有的用户
   * @param {*} req 请求对象（圈子ID从请求头 x-circle-id 获取，挂载到 req.circleId）
   * @param {*} res 响应对象
   * @returns 圈子下所有的用户数组
   */
  async getBindUserList(req, res) {
    try {
      const users = await this.circleService.getBindUserList(req.circleId);
      // 成功响应
      new Response(res).success(users);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 公告列表（D7-1，圈内成员可读）
   */
  async getAnnouncementList(req, res) {
    try {
      const circleId = this.resolveCircleId(req);
      if (!circleId) return new Response(res).fail(BIZ.MISSING_CIRCLE_ID);

      const result = await this.circleService.getAnnouncementList({
        circleId,
        userId: req.user.id
      });
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 发布公告（D7-1，圈主/管理员）
   */
  async createAnnouncement(req, res) {
    try {
      const circleId = this.resolveCircleId(req);
      if (!circleId) return new Response(res).fail(BIZ.MISSING_CIRCLE_ID);

      const result = await this.circleService.createAnnouncement({
        circleId,
        userId: req.user.id,
        content: req.body.content,
        pinned: req.body.pinned
      });
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 删除公告（D7-1，圈主/管理员）
   */
  async deleteAnnouncement(req, res) {
    try {
      const circleId = this.resolveCircleId(req);
      if (!circleId) return new Response(res).fail(BIZ.MISSING_CIRCLE_ID);

      const result = await this.circleService.deleteAnnouncement({
        id: req.params.id,
        circleId,
        userId: req.user.id
      });
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 置顶/取消置顶公告（D7-1，圈主/管理员）
   */
  async pinAnnouncement(req, res) {
    try {
      const circleId = this.resolveCircleId(req);
      if (!circleId) return new Response(res).fail(BIZ.MISSING_CIRCLE_ID);

      const result = await this.circleService.pinAnnouncement({
        id: req.params.id,
        circleId,
        userId: req.user.id,
        pinned: req.body.pinned
      });
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }
}
export default CircleController;
