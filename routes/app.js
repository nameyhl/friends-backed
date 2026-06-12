import express from "express";
import fileRoute from "./file.route.js";
import userRoute from "./user.route.js";
import circleRoute from "./circle.route.js";
import circleMapRoute from "./circleMap.route.js";

const router = express.Router();

router.use("/user", userRoute);
router.use("/file", fileRoute);
router.use("/circle", circleRoute);
router.use("/circleMap", circleMapRoute);

export default router;
