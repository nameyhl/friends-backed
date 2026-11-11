import express from "express";
const router = express.Router();

import CircleController from "../controllers/circle.controller.js";
const circleController = new CircleController();

import CircleIdMiddleware from "../middlewares/circleId.middleware.js";
const circleIdMiddleware = new CircleIdMiddleware();

import ValidateMiddleware from "../middlewares/validate.middleware.js";
import {
  createCircleValidate,
  getCircleValidate
} from "../configs/validate.config.js";
const Validate = new ValidateMiddleware();

import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();

/**
 * 圈子路由
 */
// 创建圈子（此时圈子尚不存在，不做圈子成员校验）
router.post(
  "/create",
  Validate.validate(createCircleValidate),
  jwtConfig.verify,
  (req, res) => {
    circleController.createCircle(req, res);
  }
);
// 查询所有圈子
router.get(
  "/all",
  Validate.validate(getCircleValidate, "query"),
  jwtConfig.verify,
  (req, res) => {
    circleController.getAllCircles(req, res);
  }
);
// 查询用户绑定的圈子
router.get("/getCircle/:userId", jwtConfig.verify, (req, res) => {
  circleController.getCirclesByUserId(req, res);
});
// 查询圈子下所有的用户（圈子ID从请求头 x-circle-id 获取）
router.get(
  "/getUser",
  jwtConfig.verify,
  circleIdMiddleware.require,
  (req, res) => {
    circleController.getBindUserList(req, res);
  }
);
// 圈子公告（D7-1）：circleId 可通过 body/query 指定，缺省取 x-circle-id
router.get("/announcement/list", jwtConfig.verify, (req, res) => {
  circleController.getAnnouncementList(req, res);
});
router.post("/announcement", jwtConfig.verify, (req, res) => {
  circleController.createAnnouncement(req, res);
});
router.delete("/announcement/:id", jwtConfig.verify, (req, res) => {
  circleController.deleteAnnouncement(req, res);
});
router.put("/announcement/:id/pin", jwtConfig.verify, (req, res) => {
  circleController.pinAnnouncement(req, res);
});
// 删除圈子
router.delete(
  "/delete/:id",
  jwtConfig.verify,
  circleIdMiddleware.require,
  (req, res) => {
    circleController.deleteCircle(req, res);
  }
);
export default router;
