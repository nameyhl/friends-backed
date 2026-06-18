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
      const result = await this.fileService.upload(file);
      new Response(res).success({
        message: "文件上传成功",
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
      const filename = req.query.filename;
      const fileContent = await this.fileService.getFile(filename);
      new Response(res).success({
        message: "文件获取成功",
        fileContent
      });
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
}

export default FileController;
