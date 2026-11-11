-- ============================================================
-- M5（约饭投票）数据库变更：投票参与人
-- 执行顺序：先建 food_vote_participant 表（依赖 food_vote / user）
-- 说明：
--   1) 参与人由发起人在创建投票时指定，发起人自身不写入该表，
--      判权时 creatorId 视作可投票。
--   2) 仅当投票存在参与人行时才限制“仅参与人 + 发起人可投”；
--      历史投票（无参与人行）保持圈内成员均可投，避免线上回归。
-- ============================================================

CREATE TABLE IF NOT EXISTS `food_vote_participant` (
  `id`        varchar(64)  NOT NULL COMMENT '参与人记录id（应用层生成）',
  `voteId`    varchar(64)  NOT NULL COMMENT '投票id',
  `userId`    varchar(100) NOT NULL COMMENT '参与人id',
  `createdAt` datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt` datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete`  int          NOT NULL DEFAULT 0 COMMENT '是否删除0：未删除 1：已删除',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE KEY `uk_vote_participant` (`voteId`,`userId`),
  KEY `idx_participant_user` (`userId`,`isDelete`),
  KEY `idx_participant_vote` (`voteId`),
  CONSTRAINT `fk_participant_vote` FOREIGN KEY (`voteId`) REFERENCES `food_vote`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_participant_user` FOREIGN KEY (`userId`) REFERENCES `user`(`id`)     ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=Dynamic
  COMMENT='约饭投票参与人（仅参与人+发起人可投票）';

-- ============================================================
-- 回滚（手工执行）：
--   DROP TABLE IF EXISTS `food_vote_participant`;
-- ============================================================
