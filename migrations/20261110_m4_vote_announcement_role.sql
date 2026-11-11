-- ============================================================
-- M4（决策与圈内治理）数据库变更
-- 执行顺序：user_circle.role 与唯一键 → 三张投票表 → 公告表 → 会员视图
-- 说明：
--   1) 圈主唯一权威源仍是 circle.creator（R13）。user_circle.role 只承载
--      admin/member，迁移期把圈主绑定行回填为 owner 仅用于展示，
--      权限判定不得依赖该回填值。
--   2) 重复绑定行清洗顺序：isDelete=0 优先 → updatedAt 最新 → id 最大；
--      被清洗行不可自动回滚，执行前请按需导出。
--   3) 投票改票幂等依赖 uk_vote_user，选项票数由 food_vote_record 实时统计，
--      不设冗余计数列。
-- ============================================================

-- 1. user_circle：角色列（INSTANT 加列，低锁表）
ALTER TABLE `user_circle`
  ADD COLUMN `role` varchar(20) NOT NULL DEFAULT 'member'
    COMMENT '圈子角色 member普通成员|admin管理员|owner圈主（仅展示回填，判权以 circle.creator 为准）',
  ALGORITHM=INSTANT;

-- 2. 回填圈主绑定行（幂等，可重复执行）
UPDATE `user_circle` uc
JOIN `circle` c ON c.`id` = uc.`circleId`
SET uc.`role` = 'owner'
WHERE c.`creator` = uc.`userId`
  AND uc.`isDelete` = 0;

-- 3. 清洗重复绑定行（同一 userId + circleId 只保留一条）
DROP TEMPORARY TABLE IF EXISTS `tmp_dup_user_circle`;
CREATE TEMPORARY TABLE `tmp_dup_user_circle` AS
SELECT `id` FROM (
  SELECT uc.`id`,
         ROW_NUMBER() OVER (
           PARTITION BY uc.`userId`, uc.`circleId`
           ORDER BY uc.`isDelete` ASC, uc.`updatedAt` DESC, uc.`createdAt` DESC, uc.`id` DESC
         ) AS `rn`
  FROM `user_circle` uc
) t
WHERE t.`rn` > 1;

DELETE FROM `user_circle` WHERE `id` IN (SELECT `id` FROM `tmp_dup_user_circle`);
DROP TEMPORARY TABLE `tmp_dup_user_circle`;

-- 4. 唯一键 + 角色枚举约束
ALTER TABLE `user_circle`
  ADD UNIQUE KEY `uk_user_circle` (`userId`, `circleId`),
  ADD CONSTRAINT `ck_user_circle_role` CHECK (`role` IN ('owner','admin','member'));

-- 5. 吃什么投票主表（F4）
CREATE TABLE IF NOT EXISTS `food_vote` (
  `id`          varchar(64)  NOT NULL COMMENT '投票id（应用层生成）',
  `circleId`    varchar(100) NOT NULL COMMENT '圈子id',
  `creatorId`   varchar(100) NOT NULL COMMENT '发起人id',
  `title`       varchar(100) NOT NULL DEFAULT '' COMMENT '投票标题',
  `circleMapId` varchar(100) NULL DEFAULT NULL COMMENT '发起时的地点上下文（D4-2 用它把所选店铺坐标带回地图）',
  `status`      varchar(16)  NOT NULL DEFAULT 'open' COMMENT 'open进行中|closed已结束',
  `deadline`    datetime     NOT NULL COMMENT '截止时间（默认 now+24h）',
  `closedAt`    datetime     NULL DEFAULT NULL COMMENT '结束时间',
  `createdAt`   datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt`   datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete`    int          NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  KEY `idx_circle_status_created` (`circleId`,`status`,`createdAt`,`id`),
  KEY `idx_creator` (`creatorId`),
  CONSTRAINT `fk_vote_circle`  FOREIGN KEY (`circleId`)  REFERENCES `circle`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_vote_creator` FOREIGN KEY (`creatorId`) REFERENCES `user`(`id`)   ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_vote_status` CHECK (`status` IN ('open','closed'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=Dynamic
  COMMENT='吃什么投票（F4）';

-- 6. 投票选项表（选项即圈子内已点亮店铺，快照名称/城市/地址）
CREATE TABLE IF NOT EXISTS `food_vote_option` (
  `id`           varchar(64)  NOT NULL COMMENT '选项id（应用层生成）',
  `voteId`       varchar(64)  NOT NULL COMMENT '投票id',
  `storeId`      varchar(255) NOT NULL COMMENT '店铺id → light_store.id',
  `storeName`    varchar(255) NOT NULL DEFAULT '' COMMENT '店铺名称快照',
  `storeCity`    varchar(100) NULL DEFAULT NULL COMMENT '店铺城市快照',
  `storeAddress` varchar(255) NULL DEFAULT NULL COMMENT '店铺地址快照',
  `sortNo`       int          NOT NULL DEFAULT 0 COMMENT '展示顺序',
  `createdAt`    datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt`    datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete`     int          NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE KEY `uk_vote_store` (`voteId`,`storeId`),
  KEY `idx_vote` (`voteId`,`sortNo`),
  KEY `idx_store` (`storeId`),
  CONSTRAINT `fk_option_vote`  FOREIGN KEY (`voteId`)  REFERENCES `food_vote`(`id`)  ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_option_store` FOREIGN KEY (`storeId`) REFERENCES `light_store`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=Dynamic
  COMMENT='吃什么投票选项（F4）';

-- 7. 投票记录表（一人一票，改票幂等）
CREATE TABLE IF NOT EXISTS `food_vote_record` (
  `id`        varchar(64)  NOT NULL COMMENT '记录id（应用层生成）',
  `voteId`    varchar(64)  NOT NULL COMMENT '投票id',
  `optionId`  varchar(64)  NOT NULL COMMENT '选项id',
  `userId`    varchar(100) NOT NULL COMMENT '投票人id',
  `createdAt` datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt` datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete`  int          NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE KEY `uk_vote_user` (`voteId`,`userId`),
  KEY `idx_vote_option` (`voteId`,`optionId`,`isDelete`),
  KEY `idx_option` (`optionId`),
  KEY `idx_user` (`userId`),
  CONSTRAINT `fk_record_vote`   FOREIGN KEY (`voteId`)   REFERENCES `food_vote`(`id`)        ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_record_option` FOREIGN KEY (`optionId`) REFERENCES `food_vote_option`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_record_user`   FOREIGN KEY (`userId`)   REFERENCES `user`(`id`)             ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=Dynamic
  COMMENT='吃什么投票记录（F4，一人一票）';

-- 8. 圈子公告表（F7/D7-1，最多 3 条由应用层事务保证）
CREATE TABLE IF NOT EXISTS `circle_announcement` (
  `id`         varchar(64)  NOT NULL COMMENT '公告id（应用层生成）',
  `circleId`   varchar(100) NOT NULL COMMENT '圈子id',
  `creatorId`  varchar(100) NOT NULL COMMENT '发布人id',
  `content`    varchar(500) NOT NULL COMMENT '公告内容',
  `pinned`     int          NOT NULL DEFAULT 0 COMMENT '是否置顶0否 1是（每圈最多1条由应用层保证）',
  `createdAt`  datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt`  datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete`   int          NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  KEY `idx_circle_pinned` (`circleId`,`pinned`,`createdAt`,`id`),
  CONSTRAINT `fk_ann_circle`  FOREIGN KEY (`circleId`)  REFERENCES `circle`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_ann_creator` FOREIGN KEY (`creatorId`) REFERENCES `user`(`id`)   ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_ann_pinned`  CHECK (`pinned` IN (0,1)),
  CONSTRAINT `ck_ann_content` CHECK (CHAR_LENGTH(`content`) >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=Dynamic
  COMMENT='圈子公告（F7/D7-1）';

-- 9. 会员视图补充角色字段（成员管理展示用）
CREATE OR REPLACE VIEW `user_circle_view` AS
SELECT
  `uc`.`id`          AS `id`,
  `uc`.`userId`      AS `userId`,
  `uc`.`circleId`    AS `circleId`,
  `uc`.`role`        AS `role`,
  `uc`.`isDelete`    AS `isDelete`,
  `uc`.`createdAt`   AS `createdAt`,
  `uc`.`updatedAt`   AS `updatedAt`,
  `u`.`username`     AS `username`,
  `u`.`nickname`     AS `nickname`,
  `c`.`name`         AS `circleName`,
  `c`.`description`  AS `circleDescription`,
  `c`.`creator`      AS `circleCreator`,
  `c`.`createdAt`    AS `circleCreatedTime`
FROM ((`user_circle` `uc`
  JOIN `user` `u` ON (`uc`.`userId` = `u`.`id`))
  JOIN `circle` `c` ON (`uc`.`circleId` = `c`.`id`));

-- ============================================================
-- 回滚（手工执行，按逆序）：
--   DROP VIEW IF EXISTS `user_circle_view`;   -- 先恢复旧定义
--   DROP TABLE IF EXISTS `circle_announcement`;
--   DROP TABLE IF EXISTS `food_vote_record`;
--   DROP TABLE IF EXISTS `food_vote_option`;
--   DROP TABLE IF EXISTS `food_vote`;
--   ALTER TABLE `user_circle` DROP CHECK `ck_user_circle_role`;
--   ALTER TABLE `user_circle` DROP INDEX `uk_user_circle`;
--   ALTER TABLE `user_circle` DROP COLUMN `role`;
-- 注意：被清洗的重复绑定行不可自动回滚。
-- ============================================================
