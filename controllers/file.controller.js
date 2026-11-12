import Response from "../configs/response.js";
import FileService from "../services/file.service.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();

class FileController {
  constructor() {
    this.fileService = new FileService();
  }
  /**
   * 上传文件（支持多文件）
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 上传后的文件信息
   */
  async upload(req, res) {
    try {
      // 兼容 multer.fields() 的结构：req.files 是对象 { file: [...], files: [...] }
      // 同时兼容旧的 array/any 结构：req.files 是数组
      let files = [];
      if (Array.isArray(req.files)) {
        files = req.files;
      } else if (req.files && typeof req.files === "object") {
        const fileList = req.files.file || [];
        const filesList = req.files.files || [];
        files = [...fileList, ...filesList];
      }

      if (!files || files.length === 0) {
        throw new Error("未上传文件");
      }

      const fileDataList = files.map(file => ({
        ...req.body,
        path: `/file/${req.body.circleMapId}/${file.filename}`
      }));

      const results = await this.fileService.batchUpload(fileDataList);
      const fileUrls = fileDataList.map(item => item.path);

      new Response(res).success({
        message: "文件上传成功",
        fileUrls: fileUrls,
        filenames: results
      });
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 获取文件（圈子ID从请求头 x-circle-id 获取，挂载到 req.circleId）
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 文件内容
   */
  async getFile(req, res) {
    try {
      const fileContent = await this.fileService.getFile(
        req.circleId,
        req.user?.id
      );
      new Response(res).success(fileContent);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 获取图片时间戳（圈子ID从请求头 x-circle-id 获取，挂载到 req.circleId）
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 图片时间戳
   */
  async getPictureTime(req, res) {
    try {
      const pictureTime = await this.fileService.getPictureTime(
        req.circleId,
        req.user?.id
      );
      new Response(res).success(pictureTime);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
  /**
   * 获取时间范围内的图片列表（圈子ID从请求头 x-circle-id 获取，挂载到 req.circleId）
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 图片列表
   */
  async getPictureList(req, res) {
    try {
      const pictureList = await this.fileService.getPictureList(
        req.circleId,
        req.query,
        req.user?.id
      );
      new Response(res).success(pictureList);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 获取地图下的图片列表
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 地图下的图片列表
   */
  async getPictureByCircleMapId(req, res) {
    try {
      const circleMapId = req.params.circleMapId;
      const pictureList = await this.fileService.getPictureByCircleMapId(
        circleMapId,
        req.circleId,
        req.user?.id
      );
      new Response(res).success(pictureList);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  async getScopedPictures(req, res) {
    try {
      const result = await this.fileService.getScopedPictures(
        req.circleId,
        req.query,
        req.user?.id
      );
      new Response(res).success(result);
    } catch (error) {
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
}

export default FileController;
