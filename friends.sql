/*
 Navicat Premium Data Transfer

 Source Server         : MySQL
 Source Server Type    : MySQL
 Source Server Version : 80040 (8.0.40)
 Source Host           : localhost:3306
 Source Schema         : friends

 Target Server Type    : MySQL
 Target Server Version : 80040 (8.0.40)
 File Encoding         : 65001

 Date: 28/07/2026 17:58:27
*/

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------
-- Table structure for circle
-- ----------------------------
DROP TABLE IF EXISTS `circle`;
CREATE TABLE `circle`  (
  `id` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '圈子ID',
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '圈子名称',
  `description` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '圈子描述',
  `creator` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '创建者ID',
  `createdAt` datetime NOT NULL COMMENT '创建时间',
  `updatedAt` datetime NOT NULL COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否被删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `creator`(`creator` ASC) USING BTREE,
  CONSTRAINT `creator` FOREIGN KEY (`creator`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of circle
-- ----------------------------
INSERT INTO `circle` VALUES ('3b058910-976c-4e4f-bb5a-f2fb26f49f11', 'test-admin', '大体功能实现，现在测试整个流程', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '2026-07-13 16:46:49', '2026-07-13 16:46:49', 0);
INSERT INTO `circle` VALUES ('548dc7cb-3644-4a11-8ef9-48880598dcc2', '121231231313', '', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '2026-07-13 17:40:19', '2026-07-13 17:40:19', 1);
INSERT INTO `circle` VALUES ('80e5f1b5-d39e-4822-b827-7641329e373f', 'test-admin2', '1234567', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '2026-07-27 15:05:53', '2026-07-27 15:05:53', 0);

-- ----------------------------
-- Table structure for circle_map
-- ----------------------------
DROP TABLE IF EXISTS `circle_map`;
CREATE TABLE `circle_map`  (
  `id` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '地图ID',
  `circleId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '圈子ID',
  `latitude` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '纬度',
  `longitude` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '经度',
  `address` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '地址',
  `creator` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '创建者ID',
  `description` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '描述',
  `createdAt` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '创建时间',
  `updatedAt` datetime NOT NULL COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除，1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `circleId`(`circleId` ASC) USING BTREE,
  CONSTRAINT `circleId` FOREIGN KEY (`circleId`) REFERENCES `circle` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of circle_map
-- ----------------------------
INSERT INTO `circle_map` VALUES ('1783935651255', '548dc7cb-3644-4a11-8ef9-48880598dcc2', '35.494532', '102.10153', '青海省黄南藏族自治州', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', NULL, '2026-07-13 17:40:51', '2026-07-13 17:40:51', 1);
INSERT INTO `circle_map` VALUES ('1783935654062', '548dc7cb-3644-4a11-8ef9-48880598dcc2', '36.948003', '110.407194', '陕西省延安市', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', NULL, '2026-07-13 17:40:54', '2026-07-13 17:40:54', 1);
INSERT INTO `circle_map` VALUES ('1784009790016', '3b058910-976c-4e4f-bb5a-f2fb26f49f11', '30.71193', '104.100987', '四川省成都市', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '在成都得第一个家', '2026-07-14 14:16:30', '2026-07-14 14:16:30', 1);
INSERT INTO `circle_map` VALUES ('1784009976891', '3b058910-976c-4e4f-bb5a-f2fb26f49f11', '30.711724', '104.100849', '四川省成都市', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '在成都得第一个家', '2026-07-14 14:19:36', '2026-07-14 14:19:36', 1);
INSERT INTO `circle_map` VALUES ('1784010099546', '3b058910-976c-4e4f-bb5a-f2fb26f49f11', '30.71172', '104.100829', '四川省成都市', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '成都得第一个家', '2026-07-14 14:21:39', '2026-07-14 14:21:39', 0);
INSERT INTO `circle_map` VALUES ('1784017483161', '3b058910-976c-4e4f-bb5a-f2fb26f49f11', '38.851527', '121.51762', '辽宁省大连市', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '大连第一个住得地方\n', '2026-07-14 16:24:43', '2026-07-14 16:24:43', 0);

-- ----------------------------
-- Table structure for files
-- ----------------------------
DROP TABLE IF EXISTS `files`;
CREATE TABLE `files`  (
  `id` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '文件id',
  `circleMapId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '地图id',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除',
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '文件名',
  `createdAt` datetime NULL DEFAULT NULL COMMENT '创建时间',
  `updatedAt` datetime NULL DEFAULT NULL COMMENT '更新时间',
  `path` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '文件路径',
  `uploader` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '上传人',
  `description` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '描述',
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of files
-- ----------------------------
INSERT INTO `files` VALUES ('1783935670440', '1783935651255', 1, NULL, '2026-07-02 00:00:00', '2026-07-13 17:41:10', '/file/1783935651255/file-17839356703762.png', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '');
INSERT INTO `files` VALUES ('1783935677271', '1783935654062', 1, NULL, '2026-07-25 00:00:00', '2026-07-13 17:41:17', '/file/1783935654062/file-17839356771571.jpg', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '');
INSERT INTO `files` VALUES ('1783935677770', '1783935654062', 1, NULL, '2026-07-25 00:00:00', '2026-07-13 17:41:17', '/file/1783935654062/file-17839356777591.jpg', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '');
INSERT INTO `files` VALUES ('1785230993043', '1784010099546', 0, NULL, '2026-07-28 17:29:52', '2026-07-28 17:29:53', '/file/1784010099546/file-1785230993039å¤´å.jpeg', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '111');

-- ----------------------------
-- Table structure for light_store
-- ----------------------------
DROP TABLE IF EXISTS `light_store`;
CREATE TABLE `light_store`  (
  `id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '数据库内ID',
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '店铺名称',
  `location` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '地址',
  `opentime` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '营业时间',
  `rating` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '高德评分',
  `address` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '地址',
  `recommendIndex` int NULL DEFAULT NULL COMMENT '小组评分',
  `photos` varchar(10000) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '照片列表',
  `tags` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '标签',
  `comment` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '小组评价',
  `creatorId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '创建人id',
  `partner` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL,
  `circleMapId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '点亮的map',
  `createdAt` datetime NULL DEFAULT NULL COMMENT '创建时间',
  `updatedAt` datetime NULL DEFAULT NULL COMMENT '修改时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除',
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of light_store
-- ----------------------------
INSERT INTO `light_store` VALUES ('1784084238896', '李眼镜挞挞面馆(成都店)', '104.100545,30.711243', '周一至周日 07:00-22:00', '4.6', '双水碾街道荆翠南一街22号', NULL, '[{\"title\":[],\"url\":\"https://store.is.autonavi.com/showpic/3b9b5af065f1841b0000002746588060?type=pic\"},{\"title\":[],\"url\":\"https://aos-comment.amap.com/B0J1HHB07O/comment/20260317-e4cae01fad4465f85ad0071f-7990nmWL0Jh65dE6UVqpe4.jpg\"},{\"title\":[],\"url\":\"https://aos-comment.amap.com/comment/content_service__1772786576839_74398451_1772786643081_55808578.jpg\"}]', '一根面,挞挞面', '拉完了', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', NULL, '1784010099546', '2026-07-15 10:57:18', '2026-07-15 10:57:18', 0);
INSERT INTO `light_store` VALUES ('1784085060325', '尚品蛙蛙鸡冷锅鱼', '104.104639,30.713805', '周一至周日 10:00-00:30 2026-02-14至2026-02-18 周一至周日 全天关闭', '4.5', '昭觉寺南路280号附10(动物园地铁站B口步行80米)', NULL, '[{\"title\":[],\"url\":\"https://aos-comment.amap.com/B0IR4M05BA/comment/20260311-e8f7146a94ece834f83f6f2b-9ppaI3LnGfI8YFtErYHQJn.jpg\"},{\"title\":[],\"url\":\"https://aos-comment.amap.com/B0IR4M05BA/comment/content_media_external_file_150494_ss__1747737263918_90572365.jpg\"},{\"title\":[],\"url\":\"https://aos-comment.amap.com/B0IR4M05BA/comment/content_media_external_images_media_33922_1738395997689_97328917.jpg\"}]', '冷锅鱼,猪蹄,美蛙', '拉完了', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', NULL, '1784010099546', '2026-07-15 11:11:00', '2026-07-15 11:11:00', 0);

-- ----------------------------
-- Table structure for user
-- ----------------------------
DROP TABLE IF EXISTS `user`;
CREATE TABLE `user`  (
  `id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '用户id',
  `username` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '用户名',
  `password` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '用户密码',
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '用户邮箱',
  `phone` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '电话号码',
  `nickname` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '用户昵称',
  `avatar` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '投降',
  `bio` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '个人简介',
  `createdAt` datetime NULL DEFAULT NULL COMMENT '创建时间',
  `updatedAt` datetime NULL DEFAULT NULL COMMENT '修改时间',
  `isDelete` int UNSIGNED NOT NULL DEFAULT 0 COMMENT '是否删除1：删除，0：未删除',
  `isSuperAdmin` int NOT NULL DEFAULT 0 COMMENT '是否是超级管理管，后续可能变为权限控制相关',
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of user
-- ----------------------------
INSERT INTO `user` VALUES ('7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', 'admin', '$2b$10$/d8uiA6.Upca5CoO3lWRpe7uCPeGakIXhREb7/NLSRcvU1zO896XG', '111', '11111', '超级管理员', NULL, NULL, NULL, '2026-07-28 17:57:09', 0, 1);
INSERT INTO `user` VALUES ('d240da31-aa0f-45cc-bebf-c66468120cd9', 'user1', '$2b$10$T6V5GkwkwELMwp5GUEUza.uC2KmJ6wu1s56GG5HkQed6jo5KUk9dm', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0);
INSERT INTO `user` VALUES ('eaf8df30-eeaf-477a-9d73-f4d02be1373a', 'user2', '$2b$10$cx1slRFhT3HgfbINrfFiwuC3X3xdj5VqSdv3v4WGBPOIajaSwwfYq', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 0);

-- ----------------------------
-- Table structure for user_circle
-- ----------------------------
DROP TABLE IF EXISTS `user_circle`;
CREATE TABLE `user_circle`  (
  `id` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '绑定关系Id',
  `userId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '用户id',
  `circleId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '圈子id',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除，1：已删除',
  `createdAt` datetime NOT NULL COMMENT '创建时间',
  `updatedAt` datetime NOT NULL COMMENT '修改时间',
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `userId`(`userId` ASC) USING BTREE,
  INDEX `circle_Id`(`circleId` ASC) USING BTREE,
  CONSTRAINT `circle_Id` FOREIGN KEY (`circleId`) REFERENCES `circle` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `userId` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of user_circle
-- ----------------------------
INSERT INTO `user_circle` VALUES ('183521e5-4419-4bda-9a4c-68a651a5aaf5', 'd240da31-aa0f-45cc-bebf-c66468120cd9', '80e5f1b5-d39e-4822-b827-7641329e373f', 1, '2026-07-27 16:17:18', '2026-07-27 16:17:18');
INSERT INTO `user_circle` VALUES ('2cbe53c5-5aee-45c9-a751-0c2441a389bc', 'd240da31-aa0f-45cc-bebf-c66468120cd9', '3b058910-976c-4e4f-bb5a-f2fb26f49f11', 0, '2026-07-13 16:46:53', '2026-07-13 16:46:53');
INSERT INTO `user_circle` VALUES ('2e95a23d-bb23-4b3f-a326-37dd90932e46', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '548dc7cb-3644-4a11-8ef9-48880598dcc2', 1, '2026-07-13 17:40:30', '2026-07-13 17:40:30');
INSERT INTO `user_circle` VALUES ('35996c55-37f0-4208-ae95-f5521776aedf', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '80e5f1b5-d39e-4822-b827-7641329e373f', 0, '2026-07-27 15:06:17', '2026-07-27 15:06:17');
INSERT INTO `user_circle` VALUES ('be0786c2-431e-468c-9c1e-1dc79a3fc3dc', 'eaf8df30-eeaf-477a-9d73-f4d02be1373a', '3b058910-976c-4e4f-bb5a-f2fb26f49f11', 0, '2026-07-13 16:46:53', '2026-07-13 16:46:53');
INSERT INTO `user_circle` VALUES ('c411d25d-be14-4c48-9e9b-eea90c2a2b49', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', '3b058910-976c-4e4f-bb5a-f2fb26f49f11', 0, '2026-07-13 16:46:53', '2026-07-13 16:46:53');

-- ----------------------------
-- Table structure for user_store_rating
-- ----------------------------
DROP TABLE IF EXISTS `user_store_rating`;
CREATE TABLE `user_store_rating`  (
  `id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT 'id',
  `userId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '用户id',
  `rating` int NULL DEFAULT NULL COMMENT '评分',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否被删除',
  `storeId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '店铺id',
  `createdAt` datetime NULL DEFAULT NULL COMMENT '创建时间',
  `updatedAt` datetime NULL DEFAULT NULL COMMENT '修改时间',
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = Dynamic;

-- ----------------------------
-- Records of user_store_rating
-- ----------------------------
INSERT INTO `user_store_rating` VALUES ('028969d2-d33e-494e-b24a-85a867208838', 'd240da31-aa0f-45cc-bebf-c66468120cd9', NULL, 0, '1784084238896', '2026-07-15 10:57:18', '2026-07-15 10:57:18');
INSERT INTO `user_store_rating` VALUES ('5d9342b5-f41d-4d32-8808-803afe85c80f', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', 4, 0, '1784085060325', '2026-07-15 11:11:00', '2026-07-15 11:11:00');
INSERT INTO `user_store_rating` VALUES ('6dd9d8b1-ada0-4578-ae57-79279ad874ca', 'eaf8df30-eeaf-477a-9d73-f4d02be1373a', NULL, 0, '1784085060325', '2026-07-15 11:11:00', '2026-07-15 11:11:00');
INSERT INTO `user_store_rating` VALUES ('88825701-7b78-44ba-9e5b-3ebf51c3bc5a', '7d297cbd-d459-4d5d-b2a7-5eb6e54313ae', 2, 0, '1784084238896', '2026-07-15 10:57:18', '2026-07-15 10:57:18');
INSERT INTO `user_store_rating` VALUES ('9b8889d1-6c89-4cab-853c-eed0737397d2', 'd240da31-aa0f-45cc-bebf-c66468120cd9', NULL, 0, '1784085060325', '2026-07-15 11:11:00', '2026-07-15 11:11:00');
INSERT INTO `user_store_rating` VALUES ('d671cef7-3670-4ef8-bd93-625be10e6279', 'eaf8df30-eeaf-477a-9d73-f4d02be1373a', NULL, 0, '1784084238896', '2026-07-15 10:57:18', '2026-07-15 10:57:18');

-- ----------------------------
-- View structure for circle_user_view
-- ----------------------------
DROP VIEW IF EXISTS `circle_user_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `circle_user_view` AS select `c`.`id` AS `id`,`c`.`name` AS `name`,`c`.`description` AS `description`,`c`.`creator` AS `creator`,`c`.`createdAt` AS `createdAt`,`c`.`updatedAt` AS `updatedAt`,`c`.`isDelete` AS `isDelete`,`u`.`username` AS `username`,`u`.`nickname` AS `nickname`,count((case when (`uc`.`isDelete` = 0) then `uc`.`circleId` end)) AS `userNumber` from ((`circle` `c` join `user` `u` on((`u`.`id` = `c`.`creator`))) left join `user_circle` `uc` on((`uc`.`circleId` = `c`.`id`))) group by `c`.`id`,`c`.`name`,`c`.`description`,`c`.`creator`,`c`.`createdAt`,`c`.`updatedAt`,`c`.`isDelete`,`u`.`username`,`u`.`nickname`;

-- ----------------------------
-- View structure for file_map_circle_view
-- ----------------------------
DROP VIEW IF EXISTS `file_map_circle_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `file_map_circle_view` AS select `f`.`id` AS `id`,`f`.`circleMapId` AS `circleMapId`,`f`.`isDelete` AS `isDelete`,`f`.`name` AS `name`,`f`.`createdAt` AS `createdAt`,`f`.`updatedAt` AS `updatedAt`,`f`.`path` AS `path`,`f`.`uploader` AS `uploader`,`f`.`description` AS `description`,`cm`.`address` AS `address`,`c`.`name` AS `circleName`,`c`.`id` AS `circleId`,`u`.`nickname` AS `nickname`,`u`.`username` AS `username` from (((`files` `f` left join `circle_map` `cm` on((`f`.`circleMapId` = `cm`.`id`))) left join `circle` `c` on((`cm`.`circleId` = `c`.`id`))) left join `user` `u` on((`u`.`id` = `f`.`uploader`)));

-- ----------------------------
-- View structure for light_info_view
-- ----------------------------
DROP VIEW IF EXISTS `light_info_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `light_info_view` AS select `ls`.`id` AS `id`,`ls`.`name` AS `name`,`ls`.`location` AS `location`,`ls`.`opentime` AS `opentime`,`ls`.`rating` AS `rating`,`ls`.`address` AS `address`,`ls`.`photos` AS `photos`,`ls`.`tags` AS `tags`,`ls`.`comment` AS `comment`,`ls`.`creatorId` AS `creatorId`,`ls`.`partner` AS `partner`,`ls`.`circleMapId` AS `circleMapId`,`ls`.`createdAt` AS `createdAt`,`ls`.`updatedAt` AS `updatedAt`,`ls`.`isDelete` AS `isDelete`,coalesce(avg(`usr`.`rating`),0) AS `recommendIndex` from (`light_store` `ls` left join `user_store_rating` `usr` on((`ls`.`id` = `usr`.`storeId`))) group by `ls`.`id`;

-- ----------------------------
-- View structure for user_circle_view
-- ----------------------------
DROP VIEW IF EXISTS `user_circle_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `user_circle_view` AS select `uc`.`id` AS `id`,`uc`.`userId` AS `userId`,`uc`.`circleId` AS `circleId`,`uc`.`isDelete` AS `isDelete`,`u`.`username` AS `username`,`u`.`nickname` AS `nickname`,`c`.`name` AS `circleName`,`c`.`description` AS `circleDescription`,`c`.`createdAt` AS `circleCreatedTime` from ((`user_circle` `uc` join `user` `u` on((`uc`.`userId` = `u`.`id`))) join `circle` `c` on((`uc`.`circleId` = `c`.`id`)));

-- ----------------------------
-- View structure for user_rating_view
-- ----------------------------
DROP VIEW IF EXISTS `user_rating_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `user_rating_view` AS select `usr`.`id` AS `id`,`usr`.`userId` AS `userId`,`usr`.`rating` AS `rating`,`usr`.`isDelete` AS `isDelete`,`usr`.`storeId` AS `storeId`,`usr`.`createdAt` AS `createdAt`,`usr`.`updatedAt` AS `updatedAt`,`u`.`username` AS `username`,`u`.`nickname` AS `nickname` from (`user_store_rating` `usr` left join `user` `u` on((`u`.`id` = `usr`.`userId`)));

SET FOREIGN_KEY_CHECKS = 1;
