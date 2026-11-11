-- ============================================================
-- M2（F1 地点评论与想去 / F2 消息中心）新增表
-- 执行顺序：map_point_comment → map_point_reaction → notification
-- 幂等：CREATE TABLE IF NOT EXISTS，可重复执行
-- 说明：notification.type 采用接口契约枚举（want/circleMap），
--       与数据线初稿的 reaction/map_point 命名不一致，以接口契约为准。
-- ============================================================

-- 3.4 map_point_comment 地点评论（D1-1）
CREATE TABLE IF NOT EXISTS `map_point_comment` (
  `id`          varchar(64)  NOT NULL COMMENT '评论id（应用层生成）',
  `circleId`    varchar(100) NOT NULL COMMENT '圈子id（冗余，跨圈校验 + 清理）',
  `circleMapId` varchar(100) NOT NULL COMMENT '地点id → circle_map.id',
  `userId`      varchar(100) NOT NULL COMMENT '评论人id → user.id',
  `content`     varchar(200) NOT NULL COMMENT '评论正文，上限200字符',
  `createdAt`   datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt`   datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete`    int          NOT NULL DEFAULT 0 COMMENT '逻辑删除 0未删 1已删',
  PRIMARY KEY (`id`) USING BTREE,
  KEY `idx_point_created` (`circleMapId`,`createdAt`,`id`),
  KEY `idx_circle_created` (`circleId`,`createdAt`,`id`),
  KEY `idx_user` (`userId`),
  CONSTRAINT `fk_comment_circle` FOREIGN KEY (`circleId`)    REFERENCES `circle`(`id`)     ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_comment_point`  FOREIGN KEY (`circleMapId`) REFERENCES `circle_map`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_comment_user`   FOREIGN KEY (`userId`)      REFERENCES `user`(`id`)       ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_comment_content` CHECK (CHAR_LENGTH(`content`) >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=Dynamic
  COMMENT='地点评论（F1）';

-- 3.5 map_point_reaction 想去/点赞（D1-2）
CREATE TABLE IF NOT EXISTS `map_point_reaction` (
  `id`          varchar(64)  NOT NULL COMMENT '反应id',
  `circleId`    varchar(100) NOT NULL COMMENT '圈子id（冗余，跨圈校验）',
  `circleMapId` varchar(100) NOT NULL COMMENT '地点id → circle_map.id',
  `userId`      varchar(100) NOT NULL COMMENT '用户id → user.id',
  `type`        varchar(20)  NOT NULL DEFAULT 'want' COMMENT 'want想去|like点赞',
  `createdAt`   datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '首次反应时间',
  `updatedAt`   datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最近一次切换时间',
  `isDelete`    int          NOT NULL DEFAULT 0 COMMENT '1=已取消；切换不新增行',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE KEY `uk_point_user_type` (`circleMapId`,`userId`,`type`),
  KEY `idx_point_type` (`circleMapId`,`type`,`isDelete`),
  KEY `idx_user` (`userId`,`type`,`isDelete`),
  CONSTRAINT `fk_reaction_circle` FOREIGN KEY (`circleId`)    REFERENCES `circle`(`id`)     ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_reaction_point`  FOREIGN KEY (`circleMapId`) REFERENCES `circle_map`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_reaction_user`   FOREIGN KEY (`userId`)      REFERENCES `user`(`id`)       ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_reaction_type`   CHECK (`type` IN ('want','like'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=Dynamic
  COMMENT='地点想去/点赞（F1）';

-- 3.6 notification 统一消息中心（D2-1 / D2-2）
CREATE TABLE IF NOT EXISTS `notification` (
  `id`         varchar(64)  NOT NULL COMMENT '消息id',
  `circleId`   varchar(100) NOT NULL COMMENT '消息所属圈子id（严格圈内隔离）',
  `userId`     varchar(100) NOT NULL COMMENT '收件人id → user.id（注意：本表 userId 是收件人）',
  `actorId`    varchar(100) NULL DEFAULT NULL COMMENT '触发者id → user.id；系统消息为 NULL',
  `type`       varchar(30)  NOT NULL COMMENT 'comment|want|activity_invite|activity_status|circle_join|system',
  `title`      varchar(200) NOT NULL COMMENT '动作描述（写入时固化）',
  `content`    varchar(500) NOT NULL DEFAULT '' COMMENT '摘要（写入时固化）',
  `targetType` varchar(20)  NOT NULL DEFAULT 'none' COMMENT 'activity|circleMap|circle|none',
  `targetId`   varchar(100) NOT NULL DEFAULT '' COMMENT '目标实体id（多态，不建外键）',
  `dedupeKey`  varchar(191) NULL DEFAULT NULL COMMENT '幂等键；NULL=不去重（必须写 NULL，不能写空串）',
  `isRead`     tinyint unsigned NOT NULL DEFAULT 0 COMMENT '0未读 1已读',
  `readAt`     datetime     NULL DEFAULT NULL COMMENT '标记已读时间',
  `createdAt`  datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updatedAt`  datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  `isDelete`   int          NOT NULL DEFAULT 0 COMMENT '逻辑删除',
  PRIMARY KEY (`id`) USING BTREE,
  UNIQUE KEY `uk_user_dedupe` (`userId`,`dedupeKey`),
  KEY `idx_user_circle_created` (`userId`,`circleId`,`isDelete`,`createdAt`,`id`,`type`),
  KEY `idx_user_circle_read` (`userId`,`circleId`,`isRead`,`isDelete`,`createdAt`,`id`),
  KEY `idx_circle_created` (`circleId`,`createdAt`,`id`),
  KEY `idx_actor` (`actorId`),
  CONSTRAINT `fk_notif_circle` FOREIGN KEY (`circleId`) REFERENCES `circle`(`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_notif_user`   FOREIGN KEY (`userId`)   REFERENCES `user`(`id`)   ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_notif_actor`  FOREIGN KEY (`actorId`)  REFERENCES `user`(`id`)   ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `ck_notif_isread` CHECK (`isRead` IN (0,1)),
  CONSTRAINT `ck_notif_type`   CHECK (`type` IN ('comment','want','activity_invite','activity_status','circle_join','system'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci ROW_FORMAT=Dynamic
  COMMENT='统一消息中心（F2）';
