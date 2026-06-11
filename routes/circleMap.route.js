import express from "express";
import CircleMapController from "../controllers/circleMap.controller.js";
const router = express.Router();

const circleMapController = new CircleMapController();

router.post("/create", (req, res) => {
  circleMapController.createCircleMap(req, res);
});
router.get("/all", (req, res) => {
  circleMapController.getAllCircleMaps(req, res);
});
export default router;
