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
router.post(
  "/create",
  Validate.validate(createCircleMapValidate),
  jwtConfig.verify,
  (req, res) => {
    circleMapController.createCircleMap(req, res);
  }
);
router.get("/all/:id", jwtConfig.verify, (req, res) => {
  circleMapController.getCircleMapById(req, res);
});
router.delete("/delete/:id", jwtConfig.verify, (req, res) => {
  circleMapController.deleteCircleMap(req, res);
});

export default router;
