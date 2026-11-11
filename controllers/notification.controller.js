import NotificationService from "../services/notification.service.js";
import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
import { isBizError } from "../configs/errors.js";

const logger = new LoggerConfig();

/**
 * 消息中心控制器（F2）
 */
class NotificationController {
  constructor() {
    this.notificationService = new NotificationService();
  }

  /**
   * 消息列表
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async list(req, res) {
    try {
      const result = await this.notificationService.list({
        userId: req.user?.id,
        circleId: req.circleId,
        type: req.query.type,
        cursor: req.query.cursor,
        size: req.query.size,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  /**
   * 当前圈子未读数
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async unreadCount(req, res) {
    try {
      const result = await this.notificationService.unreadCount({
        userId: req.user?.id,
        circleId: req.circleId,
        type: req.query.type,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  /**
   * 标记单条已读
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async read(req, res) {
    try {
      const result = await this.notificationService.read({
        id: req.body?.id,
        userId: req.user?.id,
        circleId: req.circleId,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  /**
   * 全部标记已读
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async readAll(req, res) {
    try {
      const result = await this.notificationService.readAll({
        userId: req.user?.id,
        circleId: req.circleId,
        type: req.body?.type,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  /**
   * 跨圈未读汇总（角标；无需 x-circle-id）
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async unreadSummary(req, res) {
    try {
      const result = await this.notificationService.unreadSummary(req.user?.id);
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  /**
   * 统一错误响应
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
}

export default NotificationController;
