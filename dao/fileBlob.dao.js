import BaseModel from "../models/base.model.js";

/**
 * 图片二进制数据访问层
 * @class
 * @extends BaseModel
 * @description 图片二进制单独存表，路径为主键，可直接按公开路径读取。
 * 之所以不放进 files 表：files 被大量 SELECT * 查询，带上 LONGBLOB 会把列表接口撑爆。
 */
class FileBlobDao extends BaseModel {
  constructor() {
    super("file_blobs");
  }

  /**
   * 保存/覆盖图片二进制
   * @param {*} blob { path, mimeType, size, data }
   */
  async save(blob) {
    const sql = `INSERT INTO file_blobs (path, mimeType, size, data, createdAt)
      VALUES (?, ?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE
        mimeType = VALUES(mimeType),
        size = VALUES(size),
        data = VALUES(data)`;
    return await this.executeSql(sql, [
      blob.path,
      blob.mimeType || "application/octet-stream",
      blob.size ?? blob.data?.length ?? 0,
      blob.data,
    ]);
  }

  /**
   * 按公开路径读取二进制
   * @param {*} path 形如 /file/{目录}/{文件名}
   * @returns {Promise<*>} { mimeType, size, data } 或 null
   */
  async findByPath(path) {
    const sql = `SELECT mimeType, size, data FROM file_blobs WHERE path = ? LIMIT 1`;
    const rows = await this.querySql(sql, [path]);
    return rows[0] || null;
  }

  /**
   * 删除某个路径的二进制
   * @param {*} path 公开路径
   */
  async deleteByPath(path) {
    return await this.executeSql(`DELETE FROM file_blobs WHERE path = ?`, [path]);
  }
}

export default FileBlobDao;
