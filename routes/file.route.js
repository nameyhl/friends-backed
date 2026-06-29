import express from "express";
import multer from "../configs/multer.config.js";
import FileController from "../controllers/file.controller.js";

const router = express.Router();

const fileController = new FileController();

router.post("/upload", multer.single("file"), (req, res) => {
  fileController.upload(req, res);
});

router.get("/getFile/:id", (req, res) => {
  fileController.getFile(req, res);
});
router.get("/getPictureTime/:id", (req, res) => {
  fileController.getPictureTime(req, res);
});

export default router;
