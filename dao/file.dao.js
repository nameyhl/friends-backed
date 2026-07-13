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

  async deleteByCircleMapId(circleMapId, connection = null) {
    const sql = `UPDATE ${this.tableName} SET isDelete = 1 WHERE circleMapId = ?`;
    return await this.executeSql(sql, [circleMapId], connection);
  }

  async deleteByCircleMapIds(circleMapIds, connection = null) {
    if (circleMapIds.length === 0) return;
    const placeholders = circleMapIds.map(() => "?").join(",");
    const sql = `UPDATE ${this.tableName} SET isDelete = 1 WHERE circleMapId IN (${placeholders})`;
    return await this.executeSql(sql, circleMapIds, connection);
  }

  async getFilePathsByCircleMapId(circleMapId, connection = null) {
    const sql = `SELECT path FROM ${this.tableName} WHERE circleMapId = ? AND isDelete = 0`;
    const result = await this.querySql(sql, [circleMapId], connection);
    return result.map(item => item.path);
  }
}

export default FileDao;
