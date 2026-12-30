import Response from "../configs/response.js";
import FileService from "../services/file.service.js";
import LoggerConfig from "../configs/logger.config.js";
import { buildStoredFileName } from "../configs/multer.config.js";
import { normalizeDateTime } from "../utils/index.js";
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

      const body = req.body || {};
      if (!body.circleMapId) {
        throw new Error("缺少 circleMapId");
      }
      let fileTimes = [];
      try {
        const parsed = JSON.parse(body.fileTimes || "[]");
        if (Array.isArray(parsed)) fileTimes = parsed;
      } catch (error) {
        fileTimes = [];
      }

      const fileDataList = files.map((file, index) => {
        const storedName = buildStoredFileName(file);
        const data = {
          name: file.originalname,
          circleMapId: body.circleMapId,
          path: `/file/${body.circleMapId}/${storedName}`
        };
        if (body.uploader !== undefined) data.uploader = body.uploader;
        if (body.description !== undefined) data.description = body.description;
        // 拍摄时间按文件逐个写入；兼容旧的整批 createdAt，未传时由模型兜底当前时间
        const shotAt =
          normalizeDateTime(fileTimes[index]) ||
          normalizeDateTime(body.createdAt);
        if (shotAt) data.createdAt = shotAt;
        // 二进制随记录一起交给服务层落库，不再依赖实例本地磁盘
        const blob = file.buffer
          ? {
              path: data.path,
              mimeType: file.mimetype,
              size: file.buffer.length,
              data: file.buffer
            }
          : null;
        return { data, blob };
      });

      const results = await this.fileService.batchUpload(fileDataList);
      const fileUrls = fileDataList.map(item => item.data.path);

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
  /**
   * 删除图片
   * @param {*} req
   * @param {*} res
   * @returns 删除结果
   */
  async deleteFile(req, res) {
    try {
      const result = await this.fileService.deleteFile(req.params.id, req.user?.id);
      new Response(res).success({
        message: "删除成功",
        ...result
      });
    } catch (error) {
      console.error("删除图片失败:", error.message);
      new Response(res).error(error.message);
    }
  }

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
