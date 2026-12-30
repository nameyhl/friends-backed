import express from "express";

import ActivityController from "../controllers/activity.controller.js";
const activityController = new ActivityController();

import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();

import multer from "multer";
import {
  activityMulter,
  activityPhotoMulter,
  imageMemoryStorage,
  imageFileFilter
} from "../configs/multer.config.js";
import Response from "../configs/response.js";
import { BIZ } from "../configs/bizCode.js";

const uploadMulter = multer({
  storage: activityMulter
});

// 活动相册图片（D3-1/A21）：一次一张，thumb 可选；图片二进制直接进内存落库，单张上限 5MB
const photoMulter = multer({
  storage: imageMemoryStorage,
  fileFilter: imageFileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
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

// 报名参加活动
router.post("/:id/join", jwtConfig.verify, (req, res) => {
  activityController.joinActivity(req, res);
});

// 取消活动（发起人/管理员，同时发圈子公告）
router.post("/:id/cancel", jwtConfig.verify, (req, res) => {
  activityController.cancelActivity(req, res);
});

// 删除活动（发起人/管理员）
router.delete("/:id", jwtConfig.verify, (req, res) => {
  activityController.deleteActivity(req, res);
});

// 删除活动照片（A22）
router.delete("/photo/:id", jwtConfig.verify, (req, res) => {
  activityController.removeActivityPhoto(req, res);
});

// 活动相册列表（A20）
router.get("/:id/photos", jwtConfig.verify, (req, res) => {
  activityController.getActivityPhotos(req, res);
});

// 上传活动照片（A21）
router.post(
  "/:id/photos",
  jwtConfig.verify,
  (req, res, next) => {
    const upload = photoMulter.fields([
      { name: "file", maxCount: 1 },
      { name: "thumb", maxCount: 1 }
    ]);
    upload(req, res, err => {
      if (err) {
        if (err.code === "LIMIT_UNEXPECTED_FILE") {
          return new Response(res).fail(
            BIZ.VALIDATION,
            "仅支持 file 与 thumb 两个上传字段，且各一张"
          );
        }
        return new Response(res).fail(
          BIZ.VALIDATION,
          err.message || "文件上传失败"
        );
      }
      next();
    });
  },
  (req, res) => {
    activityController.addActivityPhoto(req, res);
  }
);

// 活动详情（A19）：放在具名路由之后，避免 :id 捕获
router.get("/:id", jwtConfig.verify, (req, res) => {
  activityController.getActivityDetail(req, res);
});

export default router;
