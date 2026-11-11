-- ============================================================
-- M7（地点评论匿名）数据库变更
-- 执行顺序：map_point_comment 增列
-- 幂等：ADD COLUMN 重复执行会报 1060 错误，可忽略
-- 说明：
--   isAnonymous=1 时，列表展示 anonymousName，不返回真实用户信息；
--   isAnonymous=0 时沿用 user.nickname（空则 username）。
-- ============================================================

ALTER TABLE `map_point_comment`
  ADD COLUMN `isAnonymous` tinyint NOT NULL DEFAULT 0
  COMMENT '是否匿名评论 0否 1是' AFTER `content`,
  ADD COLUMN `anonymousName` varchar(50) NULL DEFAULT NULL
  COMMENT '匿名名称（isAnonymous=1 时的展示名）' AFTER `isAnonymous`;

-- ============================================================
-- 回滚（手工执行）：
--   ALTER TABLE `map_point_comment` DROP COLUMN `anonymousName`, DROP COLUMN `isAnonymous`;
-- ============================================================
