import express from "express";
import fileRoute from "./file.route.js";
import userRoute from "./user.route.js";
import circleRoute from "./circle.route.js";
import circleMapRoute from "./circleMap.route.js";
import bindUserRoute from "./bindUser.route.js";
import lightStoreRoute from "./lightStore.route.js";
import aiRoute from "./ai.route.js";
import activityRoute from "./activity.route.js";
import notificationRoute from "./notification.route.js";
import searchRoute from "./search.route.js";

import CircleIdMiddleware from "../middlewares/circleId.middleware.js";
import JWTConfig from "../configs/JWT.config.js";
const circleIdMiddleware = new CircleIdMiddleware();
const jwtConfig = new JWTConfig();

const router = express.Router();

router.use("/user", userRoute);
router.use("/file", jwtConfig.verify, circleIdMiddleware.require, fileRoute);
router.use("/circle", circleRoute);
router.use("/circleMap", jwtConfig.verify, circleIdMiddleware.require, circleMapRoute);
router.use("/bindUser", bindUserRoute);
router.use("/store", jwtConfig.verify, circleIdMiddleware.require, lightStoreRoute);
router.use("/activity", jwtConfig.verify, circleIdMiddleware.require, activityRoute);
router.use("/aiChat", jwtConfig.verify, circleIdMiddleware.require, aiRoute);
router.use("/notification", jwtConfig.verify, notificationRoute);
router.use("/search", jwtConfig.verify, circleIdMiddleware.require, searchRoute);

export default router;
