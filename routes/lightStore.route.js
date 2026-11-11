import express from "express";
import LightStoreController from "../controllers/lightStore.controller.js";
const lightStoreController = new LightStoreController();
import FoodVoteController from "../controllers/foodVote.controller.js";
const foodVoteController = new FoodVoteController();

import JWTConfig from "../configs/JWT.config.js";
import CircleIdMiddleware from "../middlewares/circleId.middleware.js";
const jwtConfig = new JWTConfig();
const circleIdMiddleware = new CircleIdMiddleware();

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

// ===== 吃什么投票（D4-1 / D4-2）=====
router.post(
  "/vote/create",
  jwtConfig.verify,
  circleIdMiddleware.require,
  (req, res) => {
    foodVoteController.createVote(req, res);
  }
);
router.get(
  "/vote/list",
  jwtConfig.verify,
  circleIdMiddleware.require,
  (req, res) => {
    foodVoteController.getVoteList(req, res);
  }
);
router.get(
  "/vote/:id",
  jwtConfig.verify,
  circleIdMiddleware.require,
  (req, res) => {
    foodVoteController.getVoteDetail(req, res);
  }
);
router.post(
  "/vote/:id/choose",
  jwtConfig.verify,
  circleIdMiddleware.require,
  (req, res) => {
    foodVoteController.chooseOption(req, res);
  }
);
router.post(
  "/vote/:id/close",
  jwtConfig.verify,
  circleIdMiddleware.require,
  (req, res) => {
    foodVoteController.closeVote(req, res);
  }
);

export default router;
