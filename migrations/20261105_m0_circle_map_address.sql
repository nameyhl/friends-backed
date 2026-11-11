-- M0: 为圈子地图记录补充地址层级，支撑后续城市 / 街道分级地图。
ALTER TABLE `circle_map`
  ADD COLUMN IF NOT EXISTS `province` varchar(100) NULL COMMENT '省/自治区/直辖市',
  ADD COLUMN IF NOT EXISTS `city` varchar(100) NULL COMMENT '城市',
  ADD COLUMN IF NOT EXISTS `district` varchar(100) NULL COMMENT '区/县',
  ADD COLUMN IF NOT EXISTS `township` varchar(100) NULL COMMENT '乡镇/街道',
  ADD COLUMN IF NOT EXISTS `street` varchar(255) NULL COMMENT '街道详情',
  ADD COLUMN IF NOT EXISTS `formatted_address` varchar(500) NULL COMMENT '高德格式化地址',
  ADD COLUMN IF NOT EXISTS `location_level` enum('city', 'street') NOT NULL DEFAULT 'city' COMMENT '地址粒度';

-- 历史版本 createdAt 为字符串，先清理空值并解析标准时间格式。
UPDATE `circle_map`
SET `createdAt` = DATE_FORMAT(
  STR_TO_DATE(TRIM(`createdAt`), '%Y-%m-%d %H:%i:%s'),
  '%Y-%m-%d %H:%i:%s'
)
WHERE `createdAt` IS NOT NULL
  AND TRIM(`createdAt`) <> ''
  AND STR_TO_DATE(TRIM(`createdAt`), '%Y-%m-%d %H:%i:%s') IS NOT NULL;

UPDATE `circle_map`
SET `createdAt` = DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s')
WHERE `createdAt` IS NULL OR TRIM(`createdAt`) = '';

ALTER TABLE `circle_map`
  MODIFY COLUMN `createdAt` datetime NOT NULL COMMENT '创建时间';

ALTER TABLE `circle_map`
  ADD INDEX `idx_circle_map_circle_city` (`circleId`, `city`),
  ADD INDEX `idx_circle_map_circle_location` (`circleId`, `district`, `township`),
  ADD INDEX `idx_circle_map_circle_created` (`circleId`, `createdAt`, `id`);
