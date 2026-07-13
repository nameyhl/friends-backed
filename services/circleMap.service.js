import CircleMapModel from "../dao/circleMap.dao.js";
import LoggerConfig from "../configs/logger.config.js";
import { v4 as uuidv4 } from "uuid";
import { deleteFilesByCircleMapId } from "../utils/file.js";
const logger = new LoggerConfig();

class CircleMapService {
  constructor() {
    this.circleMapModel = new CircleMapModel();
  }

  async createCircleMap(circleMap) {
    try {
      circleMap.id = new Date().getTime().toString();
      return await this.circleMapModel.createCircleMap(circleMap);
    } catch (error) {
      throw error;
    }
  }

  async getAllCircleMaps() {
    try {
      return await this.circleMapModel.getAllCircleMaps();
    } catch (error) {
      throw error;
    }
  }

  async getCircleMapById(id) {
    try {
      return await this.circleMapModel.findById(id);
    } catch (error) {
      throw error;
    }
  }

  async deleteCircleMap(id) {
    try {
      const mapId = await this.circleMapModel.deleteCircleMap(id);

      try {
        await deleteFilesByCircleMapId(mapId);
      } catch (error) {
        logger.error(
          `删除地图文件失败，circleMapId: ${mapId}, error: ${error.message}`
        );
      }

      return null;
    } catch (error) {
      throw error;
    }
  }
}

export default CircleMapService;