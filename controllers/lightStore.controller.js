import LightStoreService from "../services/lightStore.service.js";
import LoggerConfig from "../configs/logger.config.js";
import Response from "../configs/response.js";

const logger = new LoggerConfig();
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
  }

  // 新增点亮商铺
  async createStore(req, res) {
    try {
      const lightStore = req.body;
      const result = await this.lightStoreService.createStore(lightStore);
      new Response(res).success(result);
    } catch (error) {
      logger.error("新增点亮商铺失败", error);
      new Response(res).error(error);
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
      new Response(res).error(error);
    }
  }

  async getRecommendIndex(req, res) {
    try {
      const storeId = req.params.storeId;
      const result = await this.lightStoreService.getRecommendIndex(storeId);
      new Response(res).success(result);
    } catch (error) {
      logger.error("获取店铺推荐索引失败", error);
      new Response(res).error(error);
    }
  }
  async updateRating(req, res) {
    try {
      const data = req.body;
      const result = await this.lightStoreService.updateRating(data);
      new Response(res).success(result[0]);
    } catch (error) {
      logger.error("更新用户评分失败", error);
      new Response(res).error(error);
    }
  }
}
export default LightStoreController;
