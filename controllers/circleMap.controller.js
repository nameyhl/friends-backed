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
   * 创建圈子点亮的地图
   * @param {*} circleMap 圈子点亮的地图对象
   * @returns 创建的圈子点亮的地图对象
   */
  async createCircleMap(req, res) {
    try {
      const circleMap = req.body;
      const result = await this.circleMapService.createCircleMap(circleMap);
      new Response(res).created(result);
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
}

export default CircleMapController;
