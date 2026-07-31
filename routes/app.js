import express from "express";
import fileRoute from "./file.route.js";
import userRoute from "./user.route.js";
import circleRoute from "./circle.route.js";
import circleMapRoute from "./circleMap.route.js";
import bindUserRoute from "./bindUser.route.js";
import lightStoreRoute from "./lightStore.route.js";
import aiRoute from "./ai.route.js";

const router = express.Router();

router.use("/user", userRoute);
router.use("/file", fileRoute);
router.use("/circle", circleRoute);
router.use("/circleMap", circleMapRoute);
router.use("/bindUser", bindUserRoute);
router.use("/store", lightStoreRoute);
router.use("/aiChat", aiRoute);

export default router;
