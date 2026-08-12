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
  async upload(file) {
    file.id = new Date().getTime();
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
      file.id = new Date().getTime() + Math.floor(Math.random() * 1000);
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

  /**
   * 获取图片时间
   * @async
   * @function getPictureTime
   * @param {*} id 地图ID
   * @returns {Promise<*>} 图片时间
   * @description 用于从数据库中获取图片时间
   */
  // 获取图片时间
  async getPictureTime(id) {
    // 1、根据点亮地图查找文件说有的时间
    const TimeList = await this.fileDao.queryViewParams(
      "file_map_circle_view",
      {
        circleId: id
      },
      ["createdAt"],
      "createdAt ASC"
    );
    let timeSet = [
      ...new Set(
        TimeList.map(item =>
          item.createdAt.toLocaleString().split(" ")[0].replace(/\//g, "-")
        )
      )
    ];

    return timeSet;
  }

  // 获取时间范围内的列表
  async getPictureList(id, data) {
    // 1、根据点亮地图查找文件说有的时间
    const pictureList = await this.fileDao.queryView("file_map_circle_view", {
      circleId: id,
      createdAt: {
        gte: data.startTime,
        lte: data.endTime
      }
    });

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
          id: item.circleMapId,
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
   * 获取地图下的图片列表
   * @async
   * @function getPictureByCircleMapId
   * @param {*} circleMapId 地图ID
   * @returns {Promise<*>} 地图下的图片列表
   * @description 用于从数据库中获取地图下的图片列表
   */
  // 获取地图下的图片列表
  async getPictureByCircleMapId(circleMapId) {
    return await this.fileDao.queryView("file_map_circle_view", {
      circleMapId: circleMapId
    });
  }
}

export default FileService;
