import express from "express";
import multer from "multer";
import { multerStorage, imageFileFilter } from "../configs/multer.config.js";
import FileController from "../controllers/file.controller.js";
import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();
import ValidateMiddleware from "../middlewares/validate.middleware.js";
const Validate = new ValidateMiddleware();
import { uploadValidate } from "../configs/validate.config.js";
import Response from "../configs/response.js";

const uploadMulter = multer({
  storage: multerStorage,
  fileFilter: imageFileFilter
});

const router = express.Router();

const fileController = new FileController();
router.post(
  "/upload",
  jwtConfig.verify,
  (req, res, next) => {
    const upload = uploadMulter.fields([
      { name: "files", maxCount: 10 },
      { name: "file", maxCount: 10 }
    ]);
    upload(req, res, err => {
      if (err) {
        if (err.code === "LIMIT_UNEXPECTED_FILE") {
          return new Response(res).error(
            "不支持的文件字段名，请使用 file 或 files 作为字段名"
          );
        }
        return new Response(res).error(err.message || "文件上传失败");
      }
      next();
    });
  },
  (req, res) => {
    fileController.upload(req, res);
  }
);

// 获取当前圈子下的文件（圈子ID从请求头 x-circle-id 获取）
router.get("/getFile", jwtConfig.verify, (req, res) => {
  fileController.getFile(req, res);
});
// 获取当前圈子图片时间（圈子ID从请求头 x-circle-id 获取）
router.get("/getPictureTime", jwtConfig.verify, (req, res) => {
  fileController.getPictureTime(req, res);
});
// 获取当前圈子时间范围内的图片列表（圈子ID从请求头 x-circle-id 获取）
router.get("/getPictureList", jwtConfig.verify, (req, res) => {
  fileController.getPictureList(req, res);
});
router.get("/getPictureByCircleMapId/:circleMapId", (req, res) => {
  fileController.getPictureByCircleMapId(req, res);
});
router.get("/getScopedPictures", (req, res) => {
  fileController.getScopedPictures(req, res);
});

export default router;
