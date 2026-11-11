import LightStoreService from "../services/lightStore.service.js";
import CircleMapService from "../services/circleMap.service.js";
import CircleMapDao from "../dao/circleMap.dao.js";
import AiActionService from "../services/aiAction.service.js";
import LoggerConfig from "../configs/logger.config.js";
import Response from "../configs/response.js";
import { isBizError } from "../configs/errors.js";

const logger = new LoggerConfig();
const toKey = value => Number(Number(value).toFixed(4));

/**
 * 用于处理点亮商铺相关的路由请求
 * @class
 * @function LightStoreController
 * @description 用于处理点亮商铺相关的路由请求
 * @param {*} lightStore 点亮商铺对象
 */
class LightStoreController {
  constructor() {
    this.lightStoreService = new LightStoreService();
    this.circleMapService = new CircleMapService();
    this.circleMapDao = new CircleMapDao();
    this.aiActionService = new AiActionService();
  }

  handleError(res, error) {
    if (isBizError(error)) {
      return new Response(res).fail(error.bizCode, error.message, error.data);
    }
    logger.error(error);
    return new Response(res).error(error.message);
  }

  /**
   * 解析店铺关联的点位：优先复用同坐标点位，否则新建
   * @param {*} params { circleId, userId, name, address, lng, lat }
   */
  async resolveCircleMapId({ circleId, userId, name, address, lng, lat }) {
    const points = await this.circleMapDao.getCircleMapPointsByCircleId(
      circleId,
      userId
    );
    const existed = points.find(
      point =>
        point.longitude !== null &&
        point.latitude !== null &&
        toKey(point.longitude) === toKey(lng) &&
        toKey(point.latitude) === toKey(lat)
    );
    if (existed) return existed.id;

    const created = await this.circleMapService.createCircleMap({
      name,
      address,
      longitude: lng,
      latitude: lat,
      description: "",
      creator: userId,
      circleId,
      source: "ai"
    });
    return created.id;
  }

  // 新增点亮商铺（携带 x-ai-action-id 时以 ai_action 提议内容为准）
  async createStore(req, res) {
    const actionId = req.headers["x-ai-action-id"];
    try {
      let lightStore = req.body;
      if (actionId) {
        const action = await this.aiActionService.assertConfirmable({
          id: String(actionId),
          userId: req.user.id,
          circleId: req.circleId,
          type: "save_store"
        });
        const payload = action.payload;
        const lng = Number(payload.lng);
        const lat = Number(payload.lat);
        const circleMapId = await this.resolveCircleMapId({
          circleId: req.circleId,
          userId: req.user.id,
          name: payload.name,
          address: payload.address,
          lng,
          lat
        });
        lightStore = {
          name: payload.name,
          address: payload.address,
          location: `${lng},${lat}`,
          tags: payload.tags || "",
          comment: payload.comment || "",
          opentime: "",
          rating: "",
          photos: "",
          creatorId: req.user.id,
          partner: req.user.id,
          recommendIndex: 5,
          circleMapId
        };
      }
      const result = await this.lightStoreService.createStore(lightStore);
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
      logger.error("新增点亮商铺失败", error);
      this.handleError(res, error);
    }
  }

  // 获取通过circleMapId获取点亮商铺
  async getLightStoreByCircleMapId(req, res) {
    try {
      const data = req.params;
      const result = await this.lightStoreService.getLightStoreByCircleMapId(
        data
      );
      new Response(res).success(result);
    } catch (error) {
      logger.error("获取通过circleMapId获取点亮商铺失败", error);
      this.handleError(res, error);
    }
  }

  async getRecommendIndex(req, res) {
    try {
      const storeId = req.params.storeId;
      const result = await this.lightStoreService.getRecommendIndex(storeId);
      new Response(res).success(result);
    } catch (error) {
      logger.error("获取店铺推荐索引失败", error);
      this.handleError(res, error);
    }
  }
  async updateRating(req, res) {
    try {
      const data = req.body;
      const result = await this.lightStoreService.updateRating(data);
      new Response(res).success(result[0]);
    } catch (error) {
      logger.error("更新用户评分失败", error);
      this.handleError(res, error);
    }
  }
}
export default LightStoreController;
