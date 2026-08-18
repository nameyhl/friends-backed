import CircleModel from "../dao/circle.dao.js";
import LoggerConfig from "../configs/logger.config.js";
import { v4 as uuidv4 } from "uuid";
import { formatTime } from "../utils/index.js";
import { deleteFilesByCircleMapId } from "../utils/file.js";
const logger = new LoggerConfig();

class CircleService {
  constructor() {
    this.circleModel = new CircleModel();
  }

  /**
   * 创建圈子
   * @param {*} circle 圈子对象
   * @returns 创建结果
   */
  async createCircle(circle) {
    try {
      circle.id = uuidv4();
      circle.createdAt = formatTime(new Date());
      circle.updatedAt = formatTime(new Date());

      return await this.circleModel.createCircle(circle);
    } catch (error) {
      throw error;
    }
  }

  /**
   * 查询所有圈子
   * @param {*} req 查询参数
   * @returns 圀子数组
   */
  async getAllCircles(req) {
    try {
      return await this.circleModel.getAllCircles(req);
    } catch (error) {
      throw error;
    }
  }

  /**
   * 删除圈子
   * @param {*} id 圈子id
   * @returns 删除结果
   */
  async deleteCircle(id) {
    try {
      const mapIds = await this.circleModel.deleteCircle(id);

      for (const mapId of mapIds) {
        try {
          await deleteFilesByCircleMapId(mapId);
        } catch (error) {
          logger.error(
            `删除地图文件失败，circleMapId: ${mapId}, error: ${error.message}`
          );
        }
      }

      return null;
    } catch (error) {
      throw error;
    }
  }
  /**
   * 通过userId获取用户绑定的圈子
   * @param {*} userId 用户id
   * @returns 用户绑定的圈子数组
   */
  async getCirclesByUserId(userId) {
    try {
      return await this.circleModel.getCirclesByUserId(userId);
    } catch (error) {
      throw error;
    }
  }

  async getBindUserList(circleId) {
    try {
      return await this.circleModel.getBindUserList(circleId);
    } catch (error) {
      throw error;
    }
  }
}

export default CircleService;
