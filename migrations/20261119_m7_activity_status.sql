-- M7 活动状态（取消）、报名、删除
-- 1) activity 增加 status / canceledAt
ALTER TABLE `activity`
  ADD COLUMN `status` varchar(20) NOT NULL DEFAULT 'normal' COMMENT 'normal 正常 | cancelled 已取消' AFTER `detail`,
  ADD COLUMN `canceledAt` datetime DEFAULT NULL COMMENT '取消时间' AFTER `status`;

-- 2) 视图补上 status / canceledAt（列表页需要展示「已取消」）
CREATE OR REPLACE VIEW `activity_view` AS
SELECT
  `a`.`id` AS `id`,
  `a`.`name` AS `name`,
  `a`.`invitees` AS `invitees`,
  `a`.`startTime` AS `startTime`,
  `a`.`endTime` AS `endTime`,
  `a`.`location` AS `location`,
  `a`.`locationLngLat` AS `locationLngLat`,
  `a`.`type` AS `type`,
  `a`.`cover` AS `cover`,
  `a`.`detail` AS `detail`,
  `a`.`status` AS `status`,
  `a`.`canceledAt` AS `canceledAt`,
  `a`.`creator` AS `creator`,
  `a`.`circleId` AS `circleId`,
  `a`.`createdAt` AS `createdAt`,
  `a`.`updatedAt` AS `updatedAt`,
  `a`.`isDelete` AS `isDelete`,
  `u`.`username` AS `creatorUsername`,
  `u`.`nickname` AS `creatorNickname`
FROM ((`activity` `a`
  LEFT JOIN `user` `u` ON ((`u`.`id` = `a`.`creator`)))
  LEFT JOIN `circle` `c` ON ((`c`.`id` = `a`.`circleId`)));
