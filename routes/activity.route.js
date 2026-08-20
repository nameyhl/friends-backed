import express from "express";

import ActivityController from "../controllers/activity.controller.js";
const activityController = new ActivityController();

import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();

import multer from "multer";
import { activityMulter } from "../configs/multer.config.js";

const uploadMulter = multer({
  storage: activityMulter
});

const router = express.Router();
// 新增活动
router.post(
  "/create",
  jwtConfig.verify,
  uploadMulter.single("cover"),
  async (req, res) => {
    await activityController.addActivity(req, res);
  }
);

// 获取活动列表
router.get("/getList", jwtConfig.verify, (req, res) => {
  activityController.getActivityList(req, res);
});

// 获取用户未读活动
router.get("/unRead", jwtConfig.verify, (req, res) => {
  activityController.getUnReadActivityList(req, res);
});

// 已读活动
router.post("/markRead/:id", jwtConfig.verify, (req, res) => {
  activityController.readActivity(req, res);
});

// 到达活动
router.post("/arrive/:id", jwtConfig.verify, (req, res) => {
  activityController.arriveActivity(req, res);
});

export default router;
