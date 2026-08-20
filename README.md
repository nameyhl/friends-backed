# 老友记后端服务 (friends-backed)

「老友记」后台服务，基于 Node.js + Express 5 实现，提供圈子、用户、地图、文件、店铺、活动、AI 对话与 WebSocket 聊天等接口。

## 技术栈

| 分类 | 技术 |
| --- | --- |
| 运行时 | Node.js（ES Modules） |
| 框架 | Express 5 |
| 数据库 | MySQL 8（mysql2 连接池） |
| 鉴权 | JWT（jsonwebtoken） + bcrypt 密码加密 |
| 文件上传 | multer（支持中文文件名编码处理） |
| WebSocket | ws（聊天室） |
| AI | OpenAI 兼容 SDK（阿里云百炼 qwen） |
| 测试 | Jest + supertest |
| 日志 | 自实现彩色控制台 Logger |
| 其他 | cors、dotenv、uuid |

## 架构分层

采用经典四层架构，职责清晰：

```
routes/        路由层：定义 API 路径与中间件链
controllers/   控制层：处理请求/响应、参数校验
services/      服务层：业务逻辑编排
dao/           数据访问层：SQL 执行
```

辅助目录：

```
configs/       配置层：db 连接池、JWT、响应封装、multer、logger、validate
middlewares/   中间件：circleId（注入 x-circle-id）、validate（参数校验）
models/        数据模型：base.model
sockets/       WebSocket：chat.socket（圈子房间聊天）
utils/         工具：aiTool（AI 调用）、agent / agentTools（智能体工具）、file、index
__tests__/     单元测试
```

## API 路由

[app.js](file:///c:/Users/yyy/Desktop/11/friends/friends-backed/app.js) 在 `/api` 下挂载如下子路由；除 `user`、`circle` 外，其余路由均经过 `CircleIdMiddleware` 校验请求头 `x-circle-id`：

| 挂载路径 | 路由文件 | 说明 |
| --- | --- | --- |
| `/api/user` | user.route.js | 注册、登录、资料、头像 |
| `/api/circle` | circle.route.js | 圈子增删改查 |
| `/api/file` | file.route.js | 文件/图片上传与查询 |
| `/api/circleMap` | circleMap.route.js | 圈子地图点位 |
| `/api/bindUser` | bindUser.route.js | 用户绑定圈子 |
| `/api/store` | lightStore.route.js | 美食店铺、用户评分 |
| `/api/activity` | activity.route.js | 活动发布与查询 |
| `/api/aiChat` | ai.route.js | 流式 AI 对话（SSE） |

健康检查：`GET /health`

## 数据库

数据库结构定义在 [friends.sql](file:///c:/Users/yyy/Desktop/11/friends/friends-backed/friends.sql)，主要表：

| 表 | 说明 |
| --- | --- |
| `user` | 用户（含 isSuperAdmin 标记） |
| `circle` | 圈子 |
| `user_circle` | 用户-圈子绑定关系 |
| `circle_map` | 圈子地图点位（经纬度 + 地址） |
| `files` | 上传的文件/图片 |
| `light_store` | 点亮的美食店铺 |
| `user_store_rating` | 用户对店铺的评分 |

数据访问基于 [configs/db.config.js](file:///c:/Users/yyy/Desktop/11/friends/friends-backed/configs/db.config.js) 中的连接池封装：`getOne` / `getAll` / `execute` / `queryJoin` / `transaction`。

## 环境变量

按 `NODE_ENV` 加载 `.env.development` 或 `.env.production`，关键变量：

| 变量 | 说明 |
| --- | --- |
| `PORT` | 服务端口（开发默认 3001） |
| `DB_HOST` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` / `DB_PORT` | MySQL 连接 |
| `SECRET_KEY` | JWT 签名密钥 |
| `EXPIRES_IN` | JWT 过期时间（如 `1d`） |
| `UPLOAD_DIR` | 文件上传目录（默认 `../uploads`） |
| `AI_BASE_URL` / `AI_API_KEY` / `AI_API_MODEL` | AI 服务配置 |
| `AMAP_API_URL` / `AMAP_API_KEY` | 高德地图 API |
| `OPENWEATHERMAP_API_KEY` | 天气 API |

## 本地开发

```sh
# 安装依赖
npm install

# 开发模式（自动重启）
npm run dev      # 等价于 set NODE_ENV=development&&nodemon app.js

# 生产启动
npm start        # 等价于 set NODE_ENV=production&&node app.js
```

服务启动后：

- HTTP 监听 `PORT`（默认 3001）
- WebSocket 与 HTTP 共用同一端口，连接地址形如 `ws://host:port/<circleId>?token=<jwt>`
- 静态文件通过 `/uploads` 暴露

## 文件上传

[configs/multer.config.js](file:///c:/Users/yyy/Desktop/11/friends/friends-backed/configs/multer.config.js) 提供三种 storage：

- `multerStorage`：按 `circleMapId` 分目录存放圈子地图图片
- `avatarMulter`：按 `userId` 存放用户头像
- `activityMulter`：按 `circleId` 存放活动封面

并对中文文件名做了 `latin1 → utf8` 转码，避免乱码；仅允许 jpg/jpeg/png/gif/webp/bmp/svg 格式。

## WebSocket 聊天

[sockets/chat.socket.js](file:///c:/Users/yyy/Desktop/11/friends/friends-backed/sockets/chat.socket.js) 实现圈子内聊天：

- 连接时校验路径中的 `circleId` 与 query 中的 `token`
- 按圈子维护房间（`rooms` Map），支持加入/离开系统通知、在线用户列表、正在输入提示、心跳 ping/pong
- 空房间 5 秒后自动清理；另设 5 分钟定时清理

## 鉴权

[configs/JWT.config.js](file:///c:/Users/yyy/Desktop/11/friends/friends-backed/configs/JWT.config.js)：

- `generate(payload)` 生成 token
- `verify` 作为 Express 中间件，从 `Authorization: Bearer <token>` 解析并挂载 `req.user`

## 统一响应

[configs/response.js](file:///c:/Users/yyy/Desktop/11/friends/friends-backed/configs/response.js) 提供 `success` / `error` / `unauthorized` / `notFound` 四种格式化输出。

## 测试

```sh
# 运行 Jest 单元测试
npm test
```

测试位于 [__tests__/](file:///c:/Users/yyy/Desktop/11/friends/friends-backed/__tests__)，覆盖 logger、response、user.service 等模块。
