import express from "express";
import CircleMapController from "../controllers/circleMap.controller.js";
const router = express.Router();

const circleMapController = new CircleMapController();

import ValidateMiddleware from "../middlewares/validate.middleware.js";
import { createCircleMapValidate } from "../configs/validate.config.js";

/**
 * 圈子点亮的地图路由
 */
router.post(
  "/create",
  ValidateMiddleware.validate(createCircleMapValidate),
  (req, res) => {
    circleMapController.createCircleMap(req, res);
  }
);
router.get("/all", (req, res) => {
  circleMapController.getAllCircleMaps(req, res);
});
export default router;
