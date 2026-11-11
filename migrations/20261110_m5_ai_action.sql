-- M5 D5-1 助手待确认操作（提议-确认）落库表
CREATE TABLE IF NOT EXISTS `ai_action` (
  `id` varchar(64) NOT NULL COMMENT '服务端签发的操作 ID',
  `circleId` varchar(100) NOT NULL COMMENT '圈子 ID',
  `userId` varchar(100) NOT NULL COMMENT '发起人（仅本人可确认/取消）',
  `type` varchar(40) NOT NULL COMMENT 'create_map_point|save_store|create_activity|create_food_vote',
  `payload` json NOT NULL COMMENT '待写入字段（模型提议，用户可确认）',
  `sourceText` varchar(500) DEFAULT NULL COMMENT '触发该提议的用户原话（裁剪）',
  `status` varchar(20) NOT NULL DEFAULT 'pending' COMMENT 'pending|confirmed|cancelled|expired',
  `entityId` varchar(100) DEFAULT NULL COMMENT '确认后落库的实体 ID',
  `expireAt` datetime NOT NULL COMMENT '过期时间（创建后 10 分钟）',
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `isDelete` int NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_user_status` (`userId`, `status`),
  KEY `idx_circle` (`circleId`),
  KEY `idx_status_expire` (`status`, `expireAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='AI 助手待确认操作';
