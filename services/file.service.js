import FileDao from "../dao/file.dao.js";
import CircleMapDao from "../dao/circleMap.dao.js";
import { v4 as uuidv4 } from "uuid";
let circleMapDao = new CircleMapDao();

/**
 * 文件服务层
 * @class
 * @description 用于处理文件相关的业务逻辑
 */
class FileService {
  constructor() {
    this.fileDao = new FileDao();
  }
  /**
   * 上传文件
   * @async
   * @function upload
   * @param {*} file 文件对象
   * @returns {Promise<*>} 上传后的文件对象
   * @description 用于上传文件到数据库
   */
  async upload(file) {
    file.id = uuidv4();
    return await this.fileDao.upload(file);
  }

  /**
   * 批量上传文件
   * @async
   * @function batchUpload
   * @param {Array} files 文件对象数组
   * @returns {Promise<Array>} 上传后的文件结果数组
   * @description 用于批量上传多个文件到数据库
   */
  async batchUpload(files) {
    const uploadPromises = files.map(file => {
      file.id = uuidv4();
      return this.fileDao.upload(file);
    });
    return await Promise.all(uploadPromises);
  }

  /**
   * 获取文件
   * @async
   * @function getFile
   * @function getFile
   * @param {*} id 地图ID
   * @returns {Promise<*>} 文件内容
   * @description 用于从数据库中获取文件内容
   */
  // 获取文件
  async getFile(id, userId = "") {
    try {
      // 1、获取当前用户可见的点亮地图
      const circleMap = await circleMapDao.findById(id, userId);
      // 2、根据点亮地图查找文件
      for (const item of circleMap) {
        const files = await this.fileDao.getFile(item.id);
        item.file = files.map(file => this.mapFileRow(file));
      }
      // 3、返回文件内容
      return circleMap;
    } catch (error) {
      throw error;
    }
  }

  /**
   * 统一图片行映射（A23/§3.1 三处共用）
   * @param {*} row 原始行
   * @returns 带 source/activityId/activityName/thumbPath/width/height/date 的图片元素
   */
  mapFileRow(row) {
    const source = row.source || "point";
    const activityId = row.activityId || "";
    return {
      ...row,
      // A23：point 来源为 circleMapId，activity 来源为 activityId；其余接口保留原 file id
      id: row.source
        ? source === "activity"
          ? activityId
          : row.circleMapId
        : row.id,
      source,
      activityId,
      activityName: row.activityName || "",
      thumbPath: row.thumbPath ?? null,
      width: row.width ?? null,
      height: row.height ?? null,
      date: row.date || this.formatDate(row.createdAt)
    };
  }

  /**
   * 将创建时间格式化为 YYYY-MM-DD
   * @param {*} value 时间
   */
  formatDate(value) {
    if (!value) return "";
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }

  /**
   * 获取图片时间
   * @async
   * @function getPictureTime
   * @param {*} id 地图ID
   * @returns {Promise<*>} 图片时间
   * @description 用于从数据库中获取图片时间（地点照片 + 已结束活动照片）
   */
  // 获取图片时间
  async getPictureTime(id, userId = "") {
    return await this.fileDao.getMemoryDates(id, userId);
  }

  // 获取时间范围内的列表
  async getPictureList(id, data, userId = "") {
    const rows = await this.fileDao.getMemoryRows(id, {
      startTime: data?.startTime,
      endTime: data?.endTime,
      userId,
    });
    const pictureList = rows.map(row => this.mapFileRow(row));
    const pictureTree = await this.convertToTree(pictureList);
    return pictureTree;
  }

  // 将查询到的数据转换为树形结构
  async convertToTree(data) {
    let tree = [];
    for (const item of data) {
      let itemUploader = item.username || item.nickname;

      let obj = tree.find(
        el => el.address === item.address && el.uploader === item.uploader
      );
      if (obj) {
        obj.file.push(item);
      } else {
        tree.push({
          id: item.id,
          address: item.address,
          uploaderName: itemUploader,
          uploader: item.uploader,
          file: [item]
        });
      }
    }
    return tree;
  }

  /**
   * 获取地图下的图片列表（D8-1：不可见点位返回空）
   * @param {*} circleMapId 地图ID
   * @param {*} circleId 圈子ID
   * @param {*} userId 当前用户ID
   * @returns {Promise<*>} 地图下的图片列表
   */
  async getPictureByCircleMapId(circleMapId, circleId = "", userId = "") {
    if (circleId) {
      const point = await circleMapDao.findPointForInteraction(
        circleMapId,
        circleId,
        userId
      );
      if (!point) return [];
    }
    const rows = await this.fileDao.queryView("file_map_circle_view", {
      circleMapId: circleMapId
    });
    return rows.map(row => this.mapFileRow(row));
  }

  async getScopedPictures(circleId, query, userId = "") {
    const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 20, 1), 50);
    let cursor = null;
    if (query.cursor) {
      try {
        cursor = JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8"));
      } catch {
        throw new Error("cursor 参数无效");
      }
      if (!cursor?.createdAt || !cursor?.id) throw new Error("cursor 参数无效");
    }

    const rows = await this.fileDao.getScopedPictures(circleId, {
      ...query,
      cursor,
      limit,
      userId,
    });
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);
    const last = items[items.length - 1];
    return {
      items,
      hasMore,
      nextCursor: hasMore && last
        ? Buffer.from(JSON.stringify({ createdAt: last.createdAt, id: last.id })).toString("base64url")
        : null,
    };
  }
}

export default FileService;
