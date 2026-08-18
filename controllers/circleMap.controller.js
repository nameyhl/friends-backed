import CircleMapService from "../services/circleMap.service.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();
import Response from "../configs/response.js";

/**
 * 圈子点亮的地图控制器
 */
class CircleMapController {
  constructor() {
    this.circleMapService = new CircleMapService();
  }
  /**
   * 创建圈子点亮的地图（圈子ID从请求头 x-circle-id 获取，挂载到 req.circleId）
   * @param {*} circleMap 圈子点亮的地图对象
   * @returns 创建的圈子点亮的地图对象
   */
  async createCircleMap(req, res) {
    try {
      const circleMap = { ...req.body, circleId: req.circleId };
      const result = await this.circleMapService.createCircleMap(circleMap);
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
  /**
   * 获取所有圈子点亮的地图
   * @returns 所有圈子点亮的地图对象
   */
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
        req.circleId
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
      const result = await this.circleMapService.deleteCircleMap(req.params.id);
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
}

export default CircleMapController;
