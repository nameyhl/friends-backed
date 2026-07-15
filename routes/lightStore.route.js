import express from "express";
import LightStoreController from "../controllers/lightStore.controller.js";
const lightStoreController = new LightStoreController();

import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();

const router = express.Router();
router.post("/create", jwtConfig.verify, (req, res) => {
  lightStoreController.createStore(req, res);
});
router.get(
  "/getLightStoreByCircleMapId/:circleMapId",
  jwtConfig.verify,
  (req, res) => {
    lightStoreController.getLightStoreByCircleMapId(req, res);
  }
);
router.get("/getRecommendIndex/:storeId", jwtConfig.verify, (req, res) => {
  lightStoreController.getRecommendIndex(req, res);
});
router.put("/updateRating", jwtConfig.verify, (req, res) => {
  lightStoreController.updateRating(req, res);
});
export default router;
