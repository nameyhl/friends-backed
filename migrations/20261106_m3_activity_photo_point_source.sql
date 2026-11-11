-- ============================================================
-- M3（D3 活动归档与收口）数据库变更
-- 执行顺序：circle_map 来源列 → files 缩略图列 → activity_photo 表 → 视图
-- 说明：
--   1) circle_map 来源列沿用 03-data 终稿命名：source/sourceId/sourceUq，
--      source 取值为 manual|activity|ai（手创默认 manual）。
--   2) sourceUq 为 STORED 生成列，活动点幂等完全依赖 uk_source_uq，
--      应用层用 ON DUPLICATE KEY UPDATE id = id + affectedRows===0 判 reused。
--   3) activity_photo 走物理删除；isDelete 列恒为 0，仅用于兼容 BaseModel。
--   4) 外键按 §9-4 终裁保留，全部 ON DELETE RESTRICT。
-- ============================================================

-- 1. circle_map：活动入图（D3-3）所需列 + 来源幂等键
ALTER TABLE `circle_map`
  ADD COLUMN `name`         varchar(100) NULL DEFAULT NULL COMMENT '点位名称；活动点取活动名，空时响应回退 address',
  ADD COLUMN `lat`          decimal(10,7) NULL DEFAULT NULL COMMENT '纬度（数字，活动点由 regeo/解析写入）',
  ADD COLUMN `lng`          decimal(10,7) NULL DEFAULT NULL COMMENT '经度（数字，活动点由 regeo/解析写入）',
  ADD COLUMN `geoStatus`    tinyint unsigned NOT NULL DEFAULT 0 COMMENT '地址补全状态 0未尝试 1成功 2失败',
  ADD COLUMN `geoRetry`     tinyint unsigned NOT NULL DEFAULT 0 COMMENT '地址补全失败重试次数',
  ADD COLUMN `geoUpdatedAt` datetime NULL DEFAULT NULL COMMENT '地址补全最近一次尝试时间',
  ADD COLUMN `source`       varchar(20) NOT NULL DEFAULT 'manual' COMMENT 'manual手创|activity活动|ai AI',
  ADD COLUMN `sourceId`     varchar(100) NULL DEFAULT NULL COMMENT '来源实体id；手创为 NULL',
  ADD COLUMN `sourceUq`     varchar(120) GENERATED ALWAYS AS (
    CASE WHEN `source` = 'activity' THEN CONCAT('activity:', `sourceId`) ELSE NULL END
  ) STORED COMMENT '来源幂等生成列；仅 activity 参与唯一约束',
  ADD KEY `idx_circle_source` (`circleId`, `source`, `sourceId`),
  ADD UNIQUE KEY `uk_source_uq` (`sourceUq`),
  ADD CONSTRAINT `ck_circle_map_source` CHECK (`source` IN ('manual','activity','ai'));

-- 2. files：双尺寸上传（D3-1/A21）所需缩略图与尺寸列
ALTER TABLE `files`
  ADD COLUMN `thumbPath` varchar(500) NULL DEFAULT NULL COMMENT '缩略图路径；NULL 时前端回退 path',
  ADD COLUMN `width`     int NULL DEFAULT NULL COMMENT '原图宽度（px）',
  ADD COLUMN `height`    int NULL DEFAULT NULL COMMENT '原图高度（px）';

-- 3. activity_photo 活动照片关联（D3-1，物理删除）
CREATE TABLE IF NOT EXISTS `activity_photo` (
  `id`         varchar(64)  NOT NULL COMMENT '关联id（应用层生成）',
  `circleId`   varchar(100) NOT NULL COMMENT '圈子id（冗余，跨圈校验）',
  `activityId` varchar(255) NOT NULL COMMENT '活动id → activity.id',
  `fileId`     varchar(100) NOT NULL COMMENT '文件id → files.id',
  `userId`     varchar(255) NOT NULL COMMENT '上传人id → user.id',
  `createdAt`  datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间',
  `updatedAt`  datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete`   int          NOT NULL DEFAULT 0 COMMENT '恒为0（本表物理删除，仅兼容 BaseModel）',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE KEY `uk_activity_file` (`activityId`, `fileId`),
  KEY `idx_activity_created` (`activityId`, `createdAt`, `id`),
  KEY `idx_file` (`fileId`),
  CONSTRAINT `fk_activity_photo_activity` FOREIGN KEY (`activityId`) REFERENCES `activity`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_activity_photo_circle`   FOREIGN KEY (`circleId`)   REFERENCES `circle`(`id`)   ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_activity_photo_file`     FOREIGN KEY (`fileId`)     REFERENCES `files`(`id`)    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_activity_photo_user`     FOREIGN KEY (`userId`)     REFERENCES `user`(`id`)     ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=Dynamic
  COMMENT='活动照片关联（F3/D3-1，物理删除）';

-- 4. 文件视图补充缩略图与尺寸字段（A23 / getFile / getPictureByCircleMapId 共用）
CREATE OR REPLACE VIEW `file_map_circle_view` AS
SELECT
  `f`.`id`          AS `id`,
  `f`.`circleMapId` AS `circleMapId`,
  `f`.`isDelete`    AS `isDelete`,
  `f`.`name`        AS `name`,
  `f`.`createdAt`   AS `createdAt`,
  `f`.`updatedAt`   AS `updatedAt`,
  `f`.`path`        AS `path`,
  `f`.`thumbPath`   AS `thumbPath`,
  `f`.`width`       AS `width`,
  `f`.`height`      AS `height`,
  `f`.`uploader`    AS `uploader`,
  `f`.`description` AS `description`,
  `cm`.`address`    AS `address`,
  `c`.`name`        AS `circleName`,
  `c`.`id`          AS `circleId`,
  `u`.`nickname`    AS `nickname`,
  `u`.`username`    AS `username`
FROM (((`files` `f`
  LEFT JOIN `circle_map` `cm` ON (`f`.`circleMapId` = `cm`.`id`))
  LEFT JOIN `circle` `c` ON (`cm`.`circleId` = `c`.`id`))
  LEFT JOIN `user` `u` ON (`u`.`id` = `f`.`uploader`));
