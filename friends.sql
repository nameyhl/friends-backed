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

 Date: 11/11/2026 17:56:34
*/

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------
-- Table structure for activity
-- ----------------------------
DROP TABLE IF EXISTS `activity`;
CREATE TABLE `activity`  (
  `id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '活动id',
  `name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '活动名称',
  `invitees` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '参与人',
  `startTime` datetime NOT NULL COMMENT '开始时间',
  `endTime` datetime NOT NULL COMMENT '结束时间',
  `location` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '活动地点',
  `locationLngLat` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '活动经纬度',
  `type` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '活动类型',
  `cover` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '活动封面',
  `detail` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '活动详情',
  `creator` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '创建人id',
  `circleId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '圈子id',
  `createdAt` datetime NOT NULL COMMENT '创建时间',
  `updatedAt` datetime NOT NULL COMMENT '修改时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除',
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for activity_photo
-- ----------------------------
DROP TABLE IF EXISTS `activity_photo`;
CREATE TABLE `activity_photo`  (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '关联id（应用层生成）',
  `circleId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '圈子id（冗余，跨圈校验）',
  `activityId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '活动id → activity.id',
  `fileId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '文件id → files.id',
  `userId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '上传人id → user.id',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间',
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '恒为0（本表物理删除，仅兼容 BaseModel）',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `uk_activity_file`(`activityId` ASC, `fileId` ASC) USING BTREE,
  INDEX `idx_activity_created`(`activityId` ASC, `createdAt` ASC, `id` ASC) USING BTREE,
  INDEX `idx_file`(`fileId` ASC) USING BTREE,
  INDEX `fk_activity_photo_circle`(`circleId` ASC) USING BTREE,
  INDEX `fk_activity_photo_user`(`userId` ASC) USING BTREE,
  CONSTRAINT `fk_activity_photo_activity` FOREIGN KEY (`activityId`) REFERENCES `activity` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_activity_photo_circle` FOREIGN KEY (`circleId`) REFERENCES `circle` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_activity_photo_file` FOREIGN KEY (`fileId`) REFERENCES `files` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_activity_photo_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '活动照片关联（F3/D3-1，物理删除）' ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for ai_action
-- ----------------------------
DROP TABLE IF EXISTS `ai_action`;
CREATE TABLE `ai_action`  (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '服务端签发的操作 ID',
  `circleId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '圈子 ID',
  `userId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '发起人（仅本人可确认/取消）',
  `type` varchar(40) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT 'create_map_point|save_store|create_activity|create_food_vote',
  `payload` json NOT NULL COMMENT '待写入字段（模型提议，用户可确认）',
  `sourceText` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '触发该提议的用户原话（裁剪）',
  `status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'pending' COMMENT 'pending|confirmed|cancelled|expired',
  `entityId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '确认后落库的实体 ID',
  `expireAt` datetime NOT NULL COMMENT '过期时间（创建后 10 分钟）',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `isDelete` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `idx_user_status`(`userId` ASC, `status` ASC) USING BTREE,
  INDEX `idx_circle`(`circleId` ASC) USING BTREE,
  INDEX `idx_status_expire`(`status` ASC, `expireAt` ASC) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = 'AI 助手待确认操作' ROW_FORMAT = Dynamic;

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
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for circle_announcement
-- ----------------------------
DROP TABLE IF EXISTS `circle_announcement`;
CREATE TABLE `circle_announcement`  (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '公告id（应用层生成）',
  `circleId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '圈子id',
  `creatorId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '发布人id',
  `content` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '公告内容',
  `pinned` int NOT NULL DEFAULT 0 COMMENT '是否置顶0否 1是（每圈最多1条由应用层保证）',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `idx_circle_pinned`(`circleId` ASC, `pinned` ASC, `createdAt` ASC, `id` ASC) USING BTREE,
  INDEX `fk_ann_creator`(`creatorId` ASC) USING BTREE,
  CONSTRAINT `fk_ann_circle` FOREIGN KEY (`circleId`) REFERENCES `circle` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_ann_creator` FOREIGN KEY (`creatorId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_ann_content` CHECK (char_length(`content`) >= 1),
  CONSTRAINT `ck_ann_pinned` CHECK (`pinned` in (0,1))
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '圈子公告（F7/D7-1）' ROW_FORMAT = DYNAMIC;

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
  `createdAt` datetime NOT NULL COMMENT '创建时间',
  `updatedAt` datetime NOT NULL COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除，1：已删除',
  `province` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '省/自治区/直辖市',
  `city` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '城市',
  `district` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '区/县',
  `township` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '乡镇/街道',
  `street` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '街道详情',
  `formatted_address` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '高德格式化地址',
  `location_level` enum('city','street') CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'city' COMMENT '地址粒度',
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '点位名称；活动点取活动名，空时响应回退 address',
  `lat` decimal(10, 7) NULL DEFAULT NULL COMMENT '纬度（数字，活动点由 regeo/解析写入）',
  `lng` decimal(10, 7) NULL DEFAULT NULL COMMENT '经度（数字，活动点由 regeo/解析写入）',
  `geoStatus` tinyint UNSIGNED NOT NULL DEFAULT 0 COMMENT '地址补全状态 0未尝试 1成功 2失败',
  `geoRetry` tinyint UNSIGNED NOT NULL DEFAULT 0 COMMENT '地址补全失败重试次数',
  `geoUpdatedAt` datetime NULL DEFAULT NULL COMMENT '地址补全最近一次尝试时间',
  `source` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'manual' COMMENT 'manual手创|activity活动|ai AI',
  `sourceId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '来源实体id；手创为 NULL',
  `visibility` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'circle' COMMENT '可见范围：circle 圈子全员 / self 仅自己 / custom 指定成员',
  `sourceUq` varchar(120) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci GENERATED ALWAYS AS ((case when (`source` = _utf8mb4'activity') then concat(_utf8mb4'activity:',`sourceId`) else NULL end)) STORED COMMENT '来源幂等生成列；仅 activity 参与唯一约束' NULL,
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `uk_source_uq`(`sourceUq` ASC) USING BTREE,
  INDEX `circleId`(`circleId` ASC) USING BTREE,
  INDEX `idx_circle_map_circle_city`(`circleId` ASC, `city` ASC) USING BTREE,
  INDEX `idx_circle_map_circle_location`(`circleId` ASC, `district` ASC, `township` ASC) USING BTREE,
  INDEX `idx_circle_map_circle_created`(`circleId` ASC, `createdAt` ASC, `id` ASC) USING BTREE,
  INDEX `idx_circle_source`(`circleId` ASC, `source` ASC, `sourceId` ASC) USING BTREE,
  CONSTRAINT `circleId` FOREIGN KEY (`circleId`) REFERENCES `circle` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_circle_map_source` CHECK (`source` in (_utf8mb4'manual',_utf8mb4'activity',_utf8mb4'ai'))
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for circle_map_visibility
-- ----------------------------
DROP TABLE IF EXISTS `circle_map_visibility`;
CREATE TABLE `circle_map_visibility`  (
  `id` varchar(210) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '授权记录id（circleMapId_userId）',
  `circleMapId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '地点id → circle_map.id',
  `userId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '可见成员id → user.id',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '逻辑删除 0未删 1已删',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `uk_map_user`(`circleMapId` ASC, `userId` ASC) USING BTREE,
  INDEX `idx_user`(`userId` ASC, `isDelete` ASC) USING BTREE,
  CONSTRAINT `fk_cmv_point` FOREIGN KEY (`circleMapId`) REFERENCES `circle_map` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_cmv_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '地点指定成员可见授权（F8）' ROW_FORMAT = DYNAMIC;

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
  `thumbPath` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '缩略图路径；NULL 时前端回退 path',
  `width` int NULL DEFAULT NULL COMMENT '原图宽度（px）',
  `height` int NULL DEFAULT NULL COMMENT '原图高度（px）',
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for food_vote
-- ----------------------------
DROP TABLE IF EXISTS `food_vote`;
CREATE TABLE `food_vote`  (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '投票id（应用层生成）',
  `circleId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '圈子id',
  `creatorId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '发起人id',
  `title` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '' COMMENT '投票标题',
  `circleMapId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '发起时的地点上下文（D4-2 用它把所选店铺坐标带回地图）',
  `status` varchar(16) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'open' COMMENT 'open进行中|closed已结束',
  `deadline` datetime NOT NULL COMMENT '截止时间（默认 now+24h）',
  `closedAt` datetime NULL DEFAULT NULL COMMENT '结束时间',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `idx_circle_status_created`(`circleId` ASC, `status` ASC, `createdAt` ASC, `id` ASC) USING BTREE,
  INDEX `idx_creator`(`creatorId` ASC) USING BTREE,
  CONSTRAINT `fk_vote_circle` FOREIGN KEY (`circleId`) REFERENCES `circle` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_vote_creator` FOREIGN KEY (`creatorId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_vote_status` CHECK (`status` in (_utf8mb4'open',_utf8mb4'closed'))
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '吃什么投票（F4）' ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for food_vote_option
-- ----------------------------
DROP TABLE IF EXISTS `food_vote_option`;
CREATE TABLE `food_vote_option`  (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '选项id（应用层生成）',
  `voteId` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '投票id',
  `storeId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '店铺id → light_store.id',
  `storeName` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '' COMMENT '店铺名称快照',
  `storeCity` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '店铺城市快照',
  `storeAddress` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '店铺地址快照',
  `sortNo` int NOT NULL DEFAULT 0 COMMENT '展示顺序',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `uk_vote_store`(`voteId` ASC, `storeId` ASC) USING BTREE,
  INDEX `idx_vote`(`voteId` ASC, `sortNo` ASC) USING BTREE,
  INDEX `idx_store`(`storeId` ASC) USING BTREE,
  CONSTRAINT `fk_option_store` FOREIGN KEY (`storeId`) REFERENCES `light_store` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_option_vote` FOREIGN KEY (`voteId`) REFERENCES `food_vote` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '吃什么投票选项（F4）' ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for food_vote_participant
-- ----------------------------
DROP TABLE IF EXISTS `food_vote_participant`;
CREATE TABLE `food_vote_participant`  (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '参与人记录id（应用层生成）',
  `voteId` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '投票id',
  `userId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '参与人id',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `uk_vote_participant`(`voteId` ASC, `userId` ASC) USING BTREE,
  INDEX `idx_participant_user`(`userId` ASC, `isDelete` ASC) USING BTREE,
  INDEX `idx_participant_vote`(`voteId` ASC) USING BTREE,
  CONSTRAINT `fk_participant_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_participant_vote` FOREIGN KEY (`voteId`) REFERENCES `food_vote` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '约饭投票参与人（仅参与人+发起人可投票）' ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for food_vote_record
-- ----------------------------
DROP TABLE IF EXISTS `food_vote_record`;
CREATE TABLE `food_vote_record`  (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '记录id（应用层生成）',
  `voteId` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '投票id',
  `optionId` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '选项id',
  `userId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '投票人id',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `uk_vote_user`(`voteId` ASC, `userId` ASC) USING BTREE,
  INDEX `idx_vote_option`(`voteId` ASC, `optionId` ASC, `isDelete` ASC) USING BTREE,
  INDEX `idx_option`(`optionId` ASC) USING BTREE,
  INDEX `idx_user`(`userId` ASC) USING BTREE,
  CONSTRAINT `fk_record_option` FOREIGN KEY (`optionId`) REFERENCES `food_vote_option` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_record_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_record_vote` FOREIGN KEY (`voteId`) REFERENCES `food_vote` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '吃什么投票记录（F4，一人一票）' ROW_FORMAT = DYNAMIC;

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
  `status` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'collected' COMMENT '收藏状态：collected 已收藏 / pending 投票中待定',
  `circleMapId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '点亮的map',
  `createdAt` datetime NULL DEFAULT NULL COMMENT '创建时间',
  `updatedAt` datetime NULL DEFAULT NULL COMMENT '修改时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '是否删除',
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for map_point_comment
-- ----------------------------
DROP TABLE IF EXISTS `map_point_comment`;
CREATE TABLE `map_point_comment`  (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '评论id（应用层生成）',
  `circleId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '圈子id（冗余，跨圈校验 + 清理）',
  `circleMapId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '地点id → circle_map.id',
  `userId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '评论人id → user.id',
  `content` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '评论正文，上限200字符',
  `isAnonymous` tinyint NOT NULL DEFAULT 0 COMMENT '是否匿名评论 0否 1是',
  `anonymousName` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '匿名名称（isAnonymous=1 时的展示名）',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '逻辑删除 0未删 1已删',
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `idx_point_created`(`circleMapId` ASC, `createdAt` ASC, `id` ASC) USING BTREE,
  INDEX `idx_circle_created`(`circleId` ASC, `createdAt` ASC, `id` ASC) USING BTREE,
  INDEX `idx_user`(`userId` ASC) USING BTREE,
  CONSTRAINT `fk_comment_circle` FOREIGN KEY (`circleId`) REFERENCES `circle` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_comment_point` FOREIGN KEY (`circleMapId`) REFERENCES `circle_map` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_comment_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_comment_content` CHECK (char_length(`content`) >= 1)
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '地点评论（F1）' ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for map_point_reaction
-- ----------------------------
DROP TABLE IF EXISTS `map_point_reaction`;
CREATE TABLE `map_point_reaction`  (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '反应id',
  `circleId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '圈子id（冗余，跨圈校验）',
  `circleMapId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '地点id → circle_map.id',
  `userId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '用户id → user.id',
  `type` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'want' COMMENT 'want想去|like点赞',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '首次反应时间',
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最近一次切换时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '1=已取消；切换不新增行',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `uk_point_user_type`(`circleMapId` ASC, `userId` ASC, `type` ASC) USING BTREE,
  INDEX `idx_point_type`(`circleMapId` ASC, `type` ASC, `isDelete` ASC) USING BTREE,
  INDEX `idx_user`(`userId` ASC, `type` ASC, `isDelete` ASC) USING BTREE,
  INDEX `fk_reaction_circle`(`circleId` ASC) USING BTREE,
  CONSTRAINT `fk_reaction_circle` FOREIGN KEY (`circleId`) REFERENCES `circle` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_reaction_point` FOREIGN KEY (`circleMapId`) REFERENCES `circle_map` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_reaction_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_reaction_type` CHECK (`type` in (_utf8mb4'want',_utf8mb4'like'))
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '地点想去/点赞（F1）' ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for notification
-- ----------------------------
DROP TABLE IF EXISTS `notification`;
CREATE TABLE `notification`  (
  `id` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '消息id',
  `circleId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '消息所属圈子id（严格圈内隔离）',
  `userId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '收件人id → user.id（注意：本表 userId 是收件人）',
  `actorId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '触发者id → user.id；系统消息为 NULL',
  `type` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT 'comment|want|activity_invite|activity_status|circle_join|system',
  `title` varchar(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '动作描述（写入时固化）',
  `content` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '' COMMENT '摘要（写入时固化）',
  `targetType` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'none' COMMENT 'activity|circleMap|circle|none',
  `targetId` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT '' COMMENT '目标实体id（多态，不建外键）',
  `dedupeKey` varchar(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '幂等键；NULL=不去重（必须写 NULL，不能写空串）',
  `isRead` tinyint UNSIGNED NOT NULL DEFAULT 0 COMMENT '0未读 1已读',
  `readAt` datetime NULL DEFAULT NULL COMMENT '标记已读时间',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete` int NOT NULL DEFAULT 0 COMMENT '逻辑删除',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `uk_user_dedupe`(`userId` ASC, `dedupeKey` ASC) USING BTREE,
  INDEX `idx_user_circle_created`(`userId` ASC, `circleId` ASC, `isDelete` ASC, `createdAt` ASC, `id` ASC, `type` ASC) USING BTREE,
  INDEX `idx_user_circle_read`(`userId` ASC, `circleId` ASC, `isRead` ASC, `isDelete` ASC, `createdAt` ASC, `id` ASC) USING BTREE,
  INDEX `idx_circle_created`(`circleId` ASC, `createdAt` ASC, `id` ASC) USING BTREE,
  INDEX `idx_actor`(`actorId` ASC) USING BTREE,
  CONSTRAINT `fk_notif_actor` FOREIGN KEY (`actorId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_notif_circle` FOREIGN KEY (`circleId`) REFERENCES `circle` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_notif_user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_notif_isread` CHECK (`isRead` in (0,1)),
  CONSTRAINT `ck_notif_type` CHECK (`type` in (_utf8mb4'comment',_utf8mb4'want',_utf8mb4'activity_invite',_utf8mb4'activity_status',_utf8mb4'circle_join',_utf8mb4'system'))
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci COMMENT = '统一消息中心（F2）' ROW_FORMAT = DYNAMIC;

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
  `avatar` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '头像\r\n',
  `bio` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '个人简介',
  `createdAt` datetime NULL DEFAULT NULL COMMENT '创建时间',
  `updatedAt` datetime NULL DEFAULT NULL COMMENT '修改时间',
  `isDelete` int UNSIGNED NOT NULL DEFAULT 0 COMMENT '是否删除1：删除，0：未删除',
  `isSuperAdmin` int NOT NULL DEFAULT 0 COMMENT '是否是超级管理管，后续可能变为权限控制相关',
  `selfStyle` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NULL DEFAULT NULL COMMENT '用户口味',
  PRIMARY KEY (`id`) USING BTREE
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- Table structure for user_activity
-- ----------------------------
DROP TABLE IF EXISTS `user_activity`;
CREATE TABLE `user_activity`  (
  `id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '绑定关系id',
  `userId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '用户id',
  `activityId` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL COMMENT '活动id',
  `isDelete` int NOT NULL DEFAULT 0,
  `createdAt` datetime NULL DEFAULT NULL,
  `updatedAt` datetime NULL DEFAULT NULL,
  `isCome` int UNSIGNED NOT NULL DEFAULT 0 COMMENT '是否前往 0 未前往 1 已前往',
  `isReading` int UNSIGNED NOT NULL DEFAULT 0 COMMENT '是否已读 0 未读 1已读',
  PRIMARY KEY (`id`) USING BTREE,
  INDEX `activity`(`activityId` ASC) USING BTREE,
  INDEX `user`(`userId` ASC) USING BTREE,
  CONSTRAINT `activity` FOREIGN KEY (`activityId`) REFERENCES `activity` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `user` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = DYNAMIC;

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
  `role` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci NOT NULL DEFAULT 'member' COMMENT '圈子角色 member普通成员|admin管理员|owner圈主（仅展示回填，判权以 circle.creator 为准）',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE INDEX `uk_user_circle`(`userId` ASC, `circleId` ASC) USING BTREE,
  INDEX `userId`(`userId` ASC) USING BTREE,
  INDEX `circle_Id`(`circleId` ASC) USING BTREE,
  CONSTRAINT `circle_Id` FOREIGN KEY (`circleId`) REFERENCES `circle` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `userId` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_user_circle_role` CHECK (`role` in (_utf8mb4'owner',_utf8mb4'admin',_utf8mb4'member'))
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = DYNAMIC;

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
) ENGINE = InnoDB CHARACTER SET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci ROW_FORMAT = DYNAMIC;

-- ----------------------------
-- View structure for activity_view
-- ----------------------------
DROP VIEW IF EXISTS `activity_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `activity_view` AS select `a`.`id` AS `id`,`a`.`name` AS `name`,`a`.`invitees` AS `invitees`,`a`.`startTime` AS `startTime`,`a`.`endTime` AS `endTime`,`a`.`location` AS `location`,`a`.`locationLngLat` AS `locationLngLat`,`a`.`type` AS `type`,`a`.`cover` AS `cover`,`a`.`detail` AS `detail`,`a`.`creator` AS `creator`,`a`.`circleId` AS `circleId`,`a`.`createdAt` AS `createdAt`,`a`.`updatedAt` AS `updatedAt`,`a`.`isDelete` AS `isDelete`,`u`.`username` AS `creatorUsername`,`u`.`nickname` AS `creatorNickname` from ((`activity` `a` left join `user` `u` on((`u`.`id` = `a`.`creator`))) left join `circle` `c` on((`c`.`id` = `a`.`circleId`)));

-- ----------------------------
-- View structure for circle_user_view
-- ----------------------------
DROP VIEW IF EXISTS `circle_user_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `circle_user_view` AS select `c`.`id` AS `id`,`c`.`name` AS `name`,`c`.`description` AS `description`,`c`.`creator` AS `creator`,`c`.`createdAt` AS `createdAt`,`c`.`updatedAt` AS `updatedAt`,`c`.`isDelete` AS `isDelete`,`u`.`username` AS `username`,`u`.`nickname` AS `nickname`,count((case when (`uc`.`isDelete` = 0) then `uc`.`circleId` end)) AS `userNumber` from ((`circle` `c` join `user` `u` on((`u`.`id` = `c`.`creator`))) left join `user_circle` `uc` on((`uc`.`circleId` = `c`.`id`))) group by `c`.`id`,`c`.`name`,`c`.`description`,`c`.`creator`,`c`.`createdAt`,`c`.`updatedAt`,`c`.`isDelete`,`u`.`username`,`u`.`nickname`;

-- ----------------------------
-- View structure for file_map_circle_view
-- ----------------------------
DROP VIEW IF EXISTS `file_map_circle_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `file_map_circle_view` AS select `f`.`id` AS `id`,`f`.`circleMapId` AS `circleMapId`,`f`.`isDelete` AS `isDelete`,`f`.`name` AS `name`,`f`.`createdAt` AS `createdAt`,`f`.`updatedAt` AS `updatedAt`,`f`.`path` AS `path`,`f`.`thumbPath` AS `thumbPath`,`f`.`width` AS `width`,`f`.`height` AS `height`,`f`.`uploader` AS `uploader`,`f`.`description` AS `description`,`cm`.`address` AS `address`,`c`.`name` AS `circleName`,`c`.`id` AS `circleId`,`u`.`nickname` AS `nickname`,`u`.`username` AS `username` from (((`files` `f` left join `circle_map` `cm` on((`f`.`circleMapId` = `cm`.`id`))) left join `circle` `c` on((`cm`.`circleId` = `c`.`id`))) left join `user` `u` on((`u`.`id` = `f`.`uploader`)));

-- ----------------------------
-- View structure for light_info_view
-- ----------------------------
DROP VIEW IF EXISTS `light_info_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `light_info_view` AS select `ls`.`id` AS `id`,`ls`.`name` AS `name`,`ls`.`location` AS `location`,`ls`.`opentime` AS `opentime`,`ls`.`rating` AS `rating`,`ls`.`address` AS `address`,`ls`.`photos` AS `photos`,`ls`.`tags` AS `tags`,`ls`.`comment` AS `comment`,`ls`.`creatorId` AS `creatorId`,`ls`.`partner` AS `partner`,`ls`.`circleMapId` AS `circleMapId`,`ls`.`status` AS `status`,`ls`.`createdAt` AS `createdAt`,`ls`.`updatedAt` AS `updatedAt`,`ls`.`isDelete` AS `isDelete`,coalesce(avg(`usr`.`rating`),0) AS `recommendIndex` from (`light_store` `ls` left join `user_store_rating` `usr` on((`ls`.`id` = `usr`.`storeId`))) group by `ls`.`id`;

-- ----------------------------
-- View structure for user_activity_view
-- ----------------------------
DROP VIEW IF EXISTS `user_activity_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `user_activity_view` AS select `ua`.`id` AS `id`,`ua`.`userId` AS `userId`,`ua`.`activityId` AS `activityId`,`ua`.`isDelete` AS `isDelete`,`ua`.`createdAt` AS `createdAt`,`ua`.`updatedAt` AS `updatedAt`,`ua`.`isCome` AS `isCome`,`ua`.`isReading` AS `isReading`,`u`.`nickname` AS `nickname`,`u`.`username` AS `username`,`u`.`avatar` AS `avatar`,`a`.`circleId` AS `circleId` from ((`user_activity` `ua` left join `user` `u` on((`u`.`id` = `ua`.`userId`))) left join `activity` `a` on((`a`.`id` = `ua`.`activityId`)));

-- ----------------------------
-- View structure for user_circle_view
-- ----------------------------
DROP VIEW IF EXISTS `user_circle_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `user_circle_view` AS select `uc`.`id` AS `id`,`uc`.`userId` AS `userId`,`uc`.`circleId` AS `circleId`,`uc`.`role` AS `role`,`uc`.`isDelete` AS `isDelete`,`uc`.`createdAt` AS `createdAt`,`uc`.`updatedAt` AS `updatedAt`,`u`.`username` AS `username`,`u`.`nickname` AS `nickname`,`c`.`name` AS `circleName`,`c`.`description` AS `circleDescription`,`c`.`creator` AS `circleCreator`,`c`.`createdAt` AS `circleCreatedTime` from ((`user_circle` `uc` join `user` `u` on((`uc`.`userId` = `u`.`id`))) join `circle` `c` on((`uc`.`circleId` = `c`.`id`)));

-- ----------------------------
-- View structure for user_rating_view
-- ----------------------------
DROP VIEW IF EXISTS `user_rating_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `user_rating_view` AS select `usr`.`id` AS `id`,`usr`.`userId` AS `userId`,`usr`.`rating` AS `rating`,`usr`.`isDelete` AS `isDelete`,`usr`.`storeId` AS `storeId`,`usr`.`createdAt` AS `createdAt`,`usr`.`updatedAt` AS `updatedAt`,`u`.`username` AS `username`,`u`.`nickname` AS `nickname` from (`user_store_rating` `usr` left join `user` `u` on((`u`.`id` = `usr`.`userId`)));

SET FOREIGN_KEY_CHECKS = 1;
