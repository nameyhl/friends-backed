import express from "express";

const router = express.Router();
import CircleController from "../controllers/circle.controller.js";

const circleController = new CircleController();
/**
 * 圈子路由
 */
router.post("/create", (req, res) => {
  circleController.createCircle(req, res);
});
router.get("/all", (req, res) => {
  circleController.getAllCircles(req, res);
});
export default router;
