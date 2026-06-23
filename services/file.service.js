import FileDao from "../dao/file.dao.js";
import CircleMapDao from "../dao/circleMap.dao.js";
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
  // 上传文件
  async upload(file) {
    file.id = new Date().getTime();
    delete file.file;
    return await this.fileDao.upload(file);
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
  async getFile(id) {
    try {
      // 1、获取所有点亮的地图
      const circleMap = await circleMapDao.findById(id);
      // 2、根据点亮地图查找文件
      for (const item of circleMap) {
        item.file = await this.fileDao.getFile(item.id);
      }

      // 3、返回文件内容
      return circleMap;
    } catch (error) {
      throw error;
    }
  }
}
export default FileService;
