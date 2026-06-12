import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();

class FileController {
  /**
   * 上传文件
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @returns 上传后的文件信息
   */
  async upload(req, res) {
    try {
      await this.multer(req, res);
      new Response(res).success({
        message: "文件上传成功",
        filename: req.file.filename
      });
    } catch (error) {
      // 记录错误日志
      logger.logError(error.message);
      new Response(res).error(error.message);
    }
  }
}

export default FileController;
