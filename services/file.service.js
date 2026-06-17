import FileDao from "../dao/file.dao.js";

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
  // 上传文件
  async upload(file) {
    return await this.fileDao.upload(file);
  }
}
export default FileService;