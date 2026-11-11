import express from "express";
import NotificationController from "../controllers/notification.controller.js";
import CircleIdMiddleware from "../middlewares/circleId.middleware.js";

const router = express.Router();
const notificationController = new NotificationController();
const circleIdMiddleware = new CircleIdMiddleware();

/**
 * 消息中心路由（F2）
 * 挂载处已做 jwt 校验；本文件按需追加圈子守卫
 */
// 跨圈未读汇总无需 x-circle-id
router.get("/unread-summary", (req, res) => {
  notificationController.unreadSummary(req, res);
});

router.get("/list", circleIdMiddleware.require, (req, res) => {
  notificationController.list(req, res);
});
router.get("/unread-count", circleIdMiddleware.require, (req, res) => {
  notificationController.unreadCount(req, res);
});
router.put("/read", circleIdMiddleware.require, (req, res) => {
  notificationController.read(req, res);
});
router.put("/read-all", circleIdMiddleware.require, (req, res) => {
  notificationController.readAll(req, res);
});

export default router;
