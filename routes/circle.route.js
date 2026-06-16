import express from "express";
const router = express.Router();

import CircleController from "../controllers/circle.controller.js";
const circleController = new CircleController();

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
router.post(
  "/create",
  Validate.validate(createCircleValidate),
  jwtConfig.verify,
  (req, res) => {
    circleController.createCircle(req, res);
  }
);
router.get(
  "/all",
  Validate.validate(getCircleValidate, "query"),
  jwtConfig.verify,
  (req, res) => {
    circleController.getAllCircles(req, res);
  }
);
router.get("/user/:userId", jwtConfig.verify, (req, res) => {
  circleController.getCirclesByUserId(req, res);
});
router.delete("/delete/:id", jwtConfig.verify, (req, res) => {
  circleController.deleteCircle(req, res);
});
export default router;
