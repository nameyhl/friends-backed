import express from "express";
import AiController from "../controllers/ai.controller.js";

import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();

const aiController = new AiController();

const router = express.Router();
router.post("/auto", jwtConfig.verify, (req, res) => {
  aiController.chat(req, res);
});
router.post("/stream", jwtConfig.verify, (req, res) => {
  aiController.stream(req, res);
});
router.post("/resume", jwtConfig.verify, (req, res) => {
  aiController.resume(req, res);
});
router.post("/clarify/:id/skip", jwtConfig.verify, (req, res) => {
  aiController.skipClarify(req, res);
});
router.put("/action/:id/cancel", jwtConfig.verify, (req, res) => {
  aiController.cancelAction(req, res);
});

export default router;
