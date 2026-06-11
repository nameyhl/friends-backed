import express from "express";
import UserController from "../controllers/user.controller.js";
import ValidateMiddleware from "../middlewares/validate.middleware.js";
import { loginValidate, registerValidate } from "../configs/validate.config.js";

const userController = new UserController();

const router = express.Router();

router.post("/login", ValidateMiddleware.validate(loginValidate), (req, res) =>
  userController.login(req, res)
);
router.post(
  "/register",
  ValidateMiddleware.validate(registerValidate),
  (req, res) => userController.register(req, res)
);

export default router;
