import Response from "../configs/response.js";
import FileService from "../services/file.service.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();

class FileController {
  constructor() {
    this.fileService = new FileService();
  }
  /**
   * 上传文件
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 上传后的文件信息
   */
  async upload(req, res) {
    try {
      const file = req.file;
      if (!file) {
        throw new Error("未上传文件");
      }
      const fileUrl = `/file/${req.body.circleMapId}/${file.filename}`;
      const result = await this.fileService.upload({
        ...req.body,
        path: fileUrl
      });
      new Response(res).success({
        message: "文件上传成功",
        fileUrl: fileUrl,
        filename: result
      });
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 获取文件
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 文件内容
   */
  async getFile(req, res) {
    try {
      const id = req.params.id;
      const fileContent = await this.fileService.getFile(id);
      new Response(res).success(fileContent);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }

  /**
   * 获取图片时间戳
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 图片时间戳
   */
  async getPictureTime(req, res) {
    try {
      const id = req.params.id;
      const pictureTime = await this.fileService.getPictureTime(id);
      new Response(res).success(pictureTime);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
  /**
   * 获取时间范围内的图片列表
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 图片列表
   */
  async getPictureList(req, res) {
    try {
      const id = req.params.id;
      const pictureList = await this.fileService.getPictureList(id, req.query);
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
        circleMapId
      );
      new Response(res).success(pictureList);
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
}

export default FileController;
