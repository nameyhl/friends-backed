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

export default router;
