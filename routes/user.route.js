import express from "express";
import UserController from "../controllers/user.controller.js";
import ValidateMiddleware from "../middlewares/validate.middleware.js";
import { loginValidate, registerValidate } from "../configs/validate.config.js";
import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();

const Validate = new ValidateMiddleware();
const userController = new UserController();

const router = express.Router();

router.post("/login", Validate.validate(loginValidate), (req, res) =>
  userController.login(req, res)
);
router.post("/register", Validate.validate(registerValidate), (req, res) =>
  userController.register(req, res)
);
router.get("/getAllUser", jwtConfig.verify, (req, res) => {
  userController.getAllUser(req, res);
});

export default router;
