import CircleMapService from "../services/circleMap.service.js";
import AmapService from "../services/amap.service.js";
import AiActionService from "../services/aiAction.service.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();
import Response from "../configs/response.js";
import { isBizError } from "../configs/errors.js";

/**
 * 圈子点亮的地图控制器
 */
class CircleMapController {
  constructor() {
    this.circleMapService = new CircleMapService();
    this.amapService = new AmapService();
    this.aiActionService = new AiActionService();
  }
  /**
   * 创建圈子点亮的地图（圈子ID从请求头 x-circle-id 获取，挂载到 req.circleId）
   * 携带 x-ai-action-id 时：以 ai_action 提议内容为准，成功落库后回写 confirmed
   * @param {*} circleMap 圈子点亮的地图对象
   * @returns 创建的圈子点亮的地图对象
   */
  async createCircleMap(req, res) {
    const actionId = req.headers["x-ai-action-id"];
    try {
      let body = req.body;
      if (actionId) {
        const action = await this.aiActionService.assertConfirmable({
          id: String(actionId),
          userId: req.user.id,
          circleId: req.circleId,
          type: "create_map_point"
        });
        body = {
          ...req.body,
          name: action.payload.name,
          address: action.payload.address,
          latitude: action.payload.lat,
          longitude: action.payload.lng,
          description: action.payload.description
        };
      }
      const { latitude, longitude, address, description, name, visibility, visibleUserIds } = body;
      const circleMap = {
        latitude: Number(latitude),
        longitude: Number(longitude),
        address: String(address).trim().slice(0, 255),
        description: description ? String(description).slice(0, 255) : "",
        name: name ? String(name).trim().slice(0, 100) : "",
        creator: req.user?.id || "",
        circleId: req.circleId,
        source: actionId ? "ai" : "manual",
        visibility: visibility ? String(visibility) : "circle",
        visibleUserIds: Array.isArray(visibleUserIds) ? visibleUserIds : [],
      };
      const result = await this.circleMapService.createCircleMap(circleMap);
      if (actionId) {
        await this.aiActionService.confirm({
          id: String(actionId),
          userId: req.user.id,
          circleId: req.circleId,
          entityId: result?.id
        });
      }
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      if (isBizError(error)) {
        return new Response(res).fail(error.bizCode, error.message, error.data);
      }
      new Response(res).error(error.message);
    }
  }
  /**
   * 获取所有圈子点亮的地图
   * @returns 所有圈子点亮的地图对象
   */
  async getCircleMapAggregate(req, res) {
    try {
      const result = await this.circleMapService.getCircleMapAggregate(
        req.circleId,
        req.user?.id
      );
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 年度足迹报告（D6-1）
   * @param {*} req 请求对象（query.year 可选）
   * @param {*} res 响应对象
   */
  async getFootprintReport(req, res) {
    try {
      const result = await this.circleMapService.getFootprintReport({
        circleId: req.circleId,
        userId: req.user?.id,
        year: req.query.year,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  /**
   * 年度足迹报告长图（D6-2）
   * @param {*} req 请求对象（query.year 可选）
   * @param {*} res 响应对象
   */
  async getFootprintPoster(req, res) {
    try {
      const result = await this.circleMapService.getFootprintPoster({
        circleId: req.circleId,
        userId: req.user?.id,
        year: req.query.year,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async getCircleMapPoints(req, res) {
    try {
      const result = await this.circleMapService.getCircleMapPoints(
        req.circleId,
        req.user?.id
      );
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 地点评论列表
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async getComments(req, res) {
    try {
      const result = await this.circleMapService.getComments({
        mapId: req.params.id,
        circleId: req.circleId,
        userId: req.user?.id,
        role: req.circleRole,
        cursor: req.query.cursor,
        size: req.query.size,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  /**
   * 新增地点评论
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async addComment(req, res) {
    try {
      const result = await this.circleMapService.addComment({
        mapId: req.params.id,
        circleId: req.circleId,
        userId: req.user?.id,
        content: req.body?.content,
        isAnonymous: req.body?.isAnonymous,
        anonymousName: req.body?.anonymousName,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  /**
   * 删除地点评论
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async deleteComment(req, res) {
    try {
      const result = await this.circleMapService.deleteComment({
        commentId: req.params.id,
        circleId: req.circleId,
        userId: req.user?.id,
        role: req.circleRole,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  /**
   * 切换想去/点赞
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async toggleReaction(req, res) {
    try {
      const result = await this.circleMapService.toggleReaction({
        mapId: req.params.id,
        circleId: req.circleId,
        userId: req.user?.id,
        type: req.body?.type,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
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

  async getAllCircleMaps(req, res) {
    try {
      const result = await this.circleMapService.getAllCircleMaps();
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
  /**
   * 获取圈子点亮的地图（圈子ID从请求头 x-circle-id 获取，挂载到 req.circleId）
   * @returns 圈图点亮的地图对象
   */
  async getCircleMapById(req, res) {
    try {
      const result = await this.circleMapService.getCircleMapById(
        req.circleId,
        req.user?.id
      );
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
  /**
   * 删除圈子点亮的地图
   * @param {*} id 圈图ID
   * @returns 删除的圈子点亮的地图对象
   * @throws {Error} 圈图不存在
   */
  async deleteCircleMap(req, res) {
    try {
      const result = await this.circleMapService.deleteCircleMap(
        req.params.id,
        req.circleId
      );
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  async reverseGeocode(req, res) {
    try {
      const { location } = req.body;
      if (!location) {
        return new Response(res).error("location 参数不能为空");
      }
      const result = await this.amapService.reverseGeocode(location);
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  async searchPlace(req, res) {
    try {
      const result = await this.amapService.searchPlace(req.query);
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  async searchPlaceAround(req, res) {
    try {
      const result = await this.amapService.searchPlaceAround(req.query);
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
}

export default CircleMapController;
