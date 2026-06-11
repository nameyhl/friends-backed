import express from "express";
const router = express.Router();

import CircleController from "../controllers/circle.controller.js";
const circleController = new CircleController();

import ValidateMiddleware from "../middlewares/validate.middleware.js";
import { createCircleValidate } from "../configs/validate.config.js";

/**
 * 圈子路由
 */
router.post(
  "/create",
  ValidateMiddleware.validate(createCircleValidate),
  (req, res) => {
    circleController.createCircle(req, res);
  }
);
router.get("/all", (req, res) => {
  circleController.getAllCircles(req, res);
});
export default router;
