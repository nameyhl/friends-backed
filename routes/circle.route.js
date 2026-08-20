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
// 创建圈子
router.post(
  "/create",
  Validate.validate(createCircleValidate),
  circleIdMiddleware.require,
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
  circleIdMiddleware.require,
  jwtConfig.verify,
  (req, res) => {
    circleController.getBindUserList(req, res);
  }
);
// 删除圈子
router.delete(
  "/delete/:id",
  circleIdMiddleware.require,
  jwtConfig.verify,
  (req, res) => {
    circleController.deleteCircle(req, res);
  }
);
export default router;
