import BaseModel from "../models/base.model.js";

/**
 * 文件数据访问层
 * @class
 * @extends BaseModel
 * 数据库字段
 * @param {*} id 文件ID
 * @param {*} name 文件名
 * @param {*} path 文件路径
 * @param {*} uploader 上传人ID
 * @param {*} createdAt 创建时间
 * @param {*} updatedAt 更新时间
 * @param {*} circleMapId 地图ID
 * @description 用于处理文件相关的数据库操作
 */

class FileDao extends BaseModel {
  constructor() {
    super("files");
  }
  /**
   * 上传文件
   * @async
   * @function upload
   * @param {*} file 文件对象
   * @returns {Promise<*>} 上传后的文件对象
   * @description 用于上传文件到数据库
   */
  // 上传文件
  async upload(file) {
    return await this.create(file);
  }

  /**
   * 获取文件
   * @async
   * @function getFile
   * @param {*} id 文件ID
   * @returns {Promise<*>} 文件内容
   * @description 用于从数据库中获取文件内容
   */
  // 获取文件
  async getFile(id) {
    return await this.findByParams({ circleMapId: id });
  }

  /**
   * 获取图片时间
   * @async
   * @function getPictureTime
   * @param {*} id 地图ID
   * @returns {Promise<*>} 图片时间
   * @description 用于从数据库中获取图片时间
   */
  // 获取图片时间
  async getPictureTime(circleMapId) {
    let sql = `SELECT createdAt FROM file WHERE circleMapId = ? AND isDelete = 0`;
    return await this.getOne(sql, [circleMapId]);
  }
}

export default FileDao;
