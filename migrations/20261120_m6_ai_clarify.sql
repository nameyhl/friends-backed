-- M6 助手交互式追问（挂起-恢复）+ 圈子成员别名
-- 对应文档：DOC/智能助手-交互式追问与成员消歧开发文档.md

-- 1) 助手会话：保存挂起现场，支持 /aiChat/resume 精确恢复
CREATE TABLE IF NOT EXISTS `ai_chat_session` (
  `id`           varchar(64)  NOT NULL COMMENT '会话ID（服务端签发）',
  `circleId`     varchar(100) NOT NULL COMMENT '圈子ID',
  `userId`       varchar(100) NOT NULL COMMENT '发起人（仅本人可恢复）',
  `history`      json         NOT NULL COMMENT '完整 messages，含 assistant.tool_calls',
  `pendingCalls` json         DEFAULT NULL COMMENT '挂起时未执行的 tool_calls（原样保存）',
  `doneResults`  json         DEFAULT NULL COMMENT '挂起前已执行的 tool 结果，按 tool_call_id 索引',
  `iteration`    int          NOT NULL DEFAULT 0 COMMENT '已消耗的模型轮次',
  `status`       varchar(20)  NOT NULL DEFAULT 'active' COMMENT 'active|closed|expired',
  `expireAt`     datetime     NOT NULL COMMENT '过期时间',
  `createdAt`    datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`    datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `isDelete`     int          NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_user_status` (`userId`, `status`),
  KEY `idx_status_expire` (`status`, `expireAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='助手会话（支持挂起恢复）';

-- 2) 追问问题：一次会话可连续追问多次，答案与问题绑定
CREATE TABLE IF NOT EXISTS `ai_clarify` (
  `id`        varchar(64)  NOT NULL COMMENT '问题ID',
  `sessionId` varchar(64)  NOT NULL COMMENT '所属会话 → ai_chat_session.id',
  `circleId`  varchar(100) NOT NULL COMMENT '圈子ID',
  `userId`    varchar(100) NOT NULL COMMENT '发起人（仅本人可回答）',
  `question`  varchar(300) NOT NULL COMMENT '面向用户的问句',
  `fields`    json         NOT NULL COMMENT '问题定义（含 options）',
  `answers`   json         DEFAULT NULL COMMENT '用户答案',
  `meta`      json         DEFAULT NULL COMMENT '附加信息（如原始称呼，用于别名沉淀）',
  `status`    varchar(20)  NOT NULL DEFAULT 'pending' COMMENT 'pending|answered|skipped|expired',
  `expireAt`  datetime     NOT NULL COMMENT '过期时间',
  `createdAt` datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `isDelete`  int          NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_session` (`sessionId`, `status`),
  KEY `idx_user` (`userId`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='助手追问（待用户回答）';

-- 3) 圈子成员别名：「小张」这类圈内称呼，按圈子 + 人存储
CREATE TABLE IF NOT EXISTS `member_alias` (
  `id`         varchar(64)  NOT NULL COMMENT '别名ID',
  `circleId`   varchar(100) NOT NULL COMMENT '圈子ID（别名只在圈内生效）',
  `userId`     varchar(100) NOT NULL COMMENT '成员 userId → user.id',
  `alias`      varchar(50)  NOT NULL COMMENT '别名原文，如「小张」',
  `normalized` varchar(50)  NOT NULL COMMENT '归一化：去空格、全角转半角、小写',
  `pinyin`     varchar(100) DEFAULT NULL COMMENT '全拼，如 xiaozhang',
  `initials`   varchar(20)  DEFAULT NULL COMMENT '首字母，如 xz',
  `source`     varchar(20)  NOT NULL DEFAULT 'learned' COMMENT 'manual|learned',
  `createdBy`  varchar(100) DEFAULT NULL COMMENT '录入人（私人称呼优先）',
  `hitCount`   int          NOT NULL DEFAULT 0 COMMENT '被确认命中次数',
  `lastUsedAt` datetime     DEFAULT NULL,
  `createdAt`  datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt`  datetime     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `isDelete`   int          NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_alias` (`circleId`, `userId`, `normalized`),
  KEY `idx_lookup` (`circleId`, `normalized`),
  KEY `idx_pinyin` (`circleId`, `pinyin`),
  KEY `idx_user` (`circleId`, `userId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='圈子成员别名（圈内称呼）';
