import express from "express";

import BindUserController from "../controllers/bindUser.controller.js";
const bindUserController = new BindUserController();

const bindUserRouter = express.Router();

import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();

bindUserRouter.post("/bind", jwtConfig.verify, (res, req) =>
  bindUserController.bindUser(res, req)
);

bindUserRouter.get("/getBindUserList", jwtConfig.verify, (res, req) => {
  bindUserController.getBindUserList(res, req);
});

bindUserRouter.get("/getCircleUserList", jwtConfig.verify, (res, req) => {
  bindUserController.getCircleUserList(res, req);
});

export default bindUserRouter;
