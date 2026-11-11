import express from "express";

import SearchController from "../controllers/search.controller.js";
const searchController = new SearchController();

import JWTConfig from "../configs/JWT.config.js";
const jwtConfig = new JWTConfig();

const router = express.Router();

// 全局搜索（D9-1）：关键词为空返回 40000
router.get("/", jwtConfig.verify, (req, res) => {
  searchController.search(req, res);
});

export default router;
