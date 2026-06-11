import CircleMapService from "../services/circleMap.service.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();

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
      res.status(201).json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
  /**
   * 获取所有圈子点亮的地图
   * @returns 所有圈子点亮的地图对象
   */
  async getAllCircleMaps(req, res) {
    try {
      const result = await this.circleMapService.getAllCircleMaps();
      res.status(200).json(result);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
}

export default CircleMapController;
