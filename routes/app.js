import express from "express";
import fileRoute from "./file.route.js";
import userRoute from "./user.route.js";
import circleRoute from "./circle.route.js";
import circleMapRoute from "./circleMap.route.js";
import bindUserRoute from "./bindUser.route.js";
import lightStoreRoute from "./lightStore.route.js";
import aiRoute from "./ai.route.js";
import activityRoute from "./activity.route.js";

import CircleIdMiddleware from "../middlewares/circleId.middleware.js";
const circleIdMiddleware = new CircleIdMiddleware();

const router = express.Router();

router.use("/user", circleIdMiddleware.require, userRoute);
router.use("/file", circleIdMiddleware.require, fileRoute);
router.use("/circle", circleIdMiddleware.require, circleRoute);
router.use("/circleMap", circleIdMiddleware.require, circleMapRoute);
router.use("/bindUser", circleIdMiddleware.require, bindUserRoute);
router.use("/store", circleIdMiddleware.require, lightStoreRoute);
router.use("/activity", circleIdMiddleware.require, activityRoute);
router.use("/aiChat", circleIdMiddleware.require, aiRoute);

export default router;
