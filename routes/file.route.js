import express from "express";
import multer from "../configs/multer.config.js";
import FileController from "../controllers/file.controller.js";
import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();
import ValidateMiddleware from "../middlewares/validate.middleware.js";
const Validate = new ValidateMiddleware();
import { uploadValidate } from "../configs/validate.config.js";

const router = express.Router();

const fileController = new FileController();
router.post("/upload", jwtConfig.verify, multer.single("file"), (req, res) => {
  fileController.upload(req, res);
});

router.get("/getFile/:id", jwtConfig.verify, (req, res) => {
  fileController.getFile(req, res);
});
router.get("/getPictureTime/:id", (req, res) => {
  fileController.getPictureTime(req, res);
});
router.get("/getPictureList/:id", (req, res) => {
  fileController.getPictureList(req, res);
});
router.get("/getPictureByCircleMapId/:circleMapId", (req, res) => {
  fileController.getPictureByCircleMapId(req, res);
});

export default router;
