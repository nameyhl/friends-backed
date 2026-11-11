import express from "express";
import CircleMapController from "../controllers/circleMap.controller.js";
const router = express.Router();

const circleMapController = new CircleMapController();

import ValidateMiddleware from "../middlewares/validate.middleware.js";
import { createCircleMapValidate } from "../configs/validate.config.js";
const Validate = new ValidateMiddleware();

import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();

/**
 * 圈子点亮的地图路由
 */
// 创建圈子点亮的地图（圈子ID从请求头 x-circle-id 获取）
router.post(
  "/create",
  Validate.validate(createCircleMapValidate),
  jwtConfig.verify,
  (req, res) => {
    circleMapController.createCircleMap(req, res);
  }
);
// 获取当前圈子下点亮的地图（圈子ID从请求头 x-circle-id 获取）
router.get("/all", (req, res) => {
  circleMapController.getCircleMapById(req, res);
});
router.get("/aggregate", (req, res) => {
  circleMapController.getCircleMapAggregate(req, res);
});
router.get("/points", (req, res) => {
  circleMapController.getCircleMapPoints(req, res);
});
// 年度足迹报告（F6/D6-1）
router.get("/report", (req, res) => {
  circleMapController.getFootprintReport(req, res);
});
// 年度足迹报告长图（D6-2）
router.get("/report/poster", (req, res) => {
  circleMapController.getFootprintPoster(req, res);
});
router.post("/geocode", (req, res) => {
  circleMapController.reverseGeocode(req, res);
});
router.get("/search", (req, res) => {
  circleMapController.searchPlace(req, res);
});
router.get("/around", (req, res) => {
  circleMapController.searchPlaceAround(req, res);
});
// 地点评论（F1）
router.get("/:id/comments", (req, res) => {
  circleMapController.getComments(req, res);
});
router.post("/:id/comments", (req, res) => {
  circleMapController.addComment(req, res);
});
router.delete("/comment/:id", (req, res) => {
  circleMapController.deleteComment(req, res);
});
// 想去/点赞（F1）
router.post("/:id/react", (req, res) => {
  circleMapController.toggleReaction(req, res);
});
router.delete("/delete/:id", (req, res) => {
  circleMapController.deleteCircleMap(req, res);
});

export default router;
