import express from "express";

import BindUserController from "../controllers/bindUser.controller.js";
const bindUserController = new BindUserController();

const bindUserRouter = express.Router();

import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();

// 绑定用户
bindUserRouter.post("/bind", jwtConfig.verify, (res, req) =>
  bindUserController.bindUser(res, req)
);

// 获取绑定用户列表
bindUserRouter.get("/getBindUserList", jwtConfig.verify, (res, req) => {
  bindUserController.getBindUserList(res, req);
});

// 获取用户圈列表
bindUserRouter.get("/getCircleUserList", jwtConfig.verify, (res, req) => {
  bindUserController.getCircleUserList(res, req);
});

// 解绑用户
bindUserRouter.delete("/unbind/:id", jwtConfig.verify, (res, req) =>
  bindUserController.userUnbindCircle(res, req)
);

export default bindUserRouter;
