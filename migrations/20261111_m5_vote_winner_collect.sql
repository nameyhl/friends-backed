-- ============================================================
-- M5（约饭投票）数据库变更：投票结束后胜出店铺才进入收藏
-- 说明：
--   1) light_store 增加 status：
--      collected = 已收藏（列表可见）；
--      pending   = 投票中待定（由发起投票写入，不进入收藏列表）。
--   2) 投票结束（手动结束或到期）时，仅得票最高且票数 > 0 的店铺
--      被更新为 collected，进入吃什么呢收藏列表。
--   3) light_info_view 透出 status，供收藏列表按 collected 过滤。
-- ============================================================

ALTER TABLE `light_store`
  ADD COLUMN `status` varchar(20) NOT NULL DEFAULT 'collected'
  COMMENT '收藏状态：collected 已收藏 / pending 投票中待定'
  AFTER `partner`;

DROP VIEW IF EXISTS `light_info_view`;
CREATE ALGORITHM = UNDEFINED SQL SECURITY DEFINER VIEW `light_info_view` AS
select `ls`.`id` AS `id`,`ls`.`name` AS `name`,`ls`.`location` AS `location`,`ls`.`opentime` AS `opentime`,`ls`.`rating` AS `rating`,`ls`.`address` AS `address`,`ls`.`photos` AS `photos`,`ls`.`tags` AS `tags`,`ls`.`comment` AS `comment`,`ls`.`creatorId` AS `creatorId`,`ls`.`partner` AS `partner`,`ls`.`circleMapId` AS `circleMapId`,`ls`.`status` AS `status`,`ls`.`createdAt` AS `createdAt`,`ls`.`updatedAt` AS `updatedAt`,`ls`.`isDelete` AS `isDelete`,coalesce(avg(`usr`.`rating`),0) AS `recommendIndex`
from (`light_store` `ls` left join `user_store_rating` `usr` on((`ls`.`id` = `usr`.`storeId`)))
group by `ls`.`id`;

-- ============================================================
-- 回滚（手工执行）：
--   ALTER TABLE `light_store` DROP COLUMN `status`;
--   并恢复 light_info_view 原定义（不含 status）。
-- ============================================================
