-- ============================================================
-- M6（F6 年度足迹报告 / F8 点位可见范围）数据库变更
-- 执行顺序：circle_map 增列 → circle_map_visibility 建表
-- 幂等：ADD COLUMN 前请先确认列不存在（可重复执行时忽略 1060 错误）
-- 说明：
--   1) visibility 取值：
--      circle = 圈子全员可见（默认，存量数据全部按此处理）；
--      self   = 仅创建者可见；
--      custom = 仅创建者与 circle_map_visibility 中列出的成员可见。
--   2) circle_map_visibility 记录 custom 点位的授权成员，
--      唯一键 (circleMapId, userId) 支持覆盖式保存。
-- ============================================================

ALTER TABLE `circle_map`
  ADD COLUMN `visibility` varchar(20) NOT NULL DEFAULT 'circle'
  COMMENT '可见范围：circle 圈子全员 / self 仅自己 / custom 指定成员'
  AFTER `sourceId`;

CREATE TABLE IF NOT EXISTS `circle_map_visibility` (
  `id`          varchar(210) NOT NULL COMMENT '授权记录id（circleMapId_userId）',
  `circleMapId` varchar(100) NOT NULL COMMENT '地点id → circle_map.id',
  `userId`      varchar(100) NOT NULL COMMENT '可见成员id → user.id',
  `createdAt`   datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt`   datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete`    int          NOT NULL DEFAULT 0 COMMENT '逻辑删除 0未删 1已删',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE KEY `uk_map_user` (`circleMapId`,`userId`),
  KEY `idx_user` (`userId`,`isDelete`),
  CONSTRAINT `fk_cmv_point` FOREIGN KEY (`circleMapId`) REFERENCES `circle_map`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_cmv_user`  FOREIGN KEY (`userId`)      REFERENCES `user`(`id`)       ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=Dynamic
  COMMENT='地点指定成员可见授权（F8）';

-- ============================================================
-- 回滚（手工执行）：
--   DROP TABLE IF EXISTS `circle_map_visibility`;
--   ALTER TABLE `circle_map` DROP COLUMN `visibility`;
-- ============================================================
