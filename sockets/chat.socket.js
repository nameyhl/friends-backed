import jwt from "jsonwebtoken";
import { WebSocketServer } from "ws";
import LoggerConfig from "../configs/logger.config.js";

const logger = new LoggerConfig();
const SECRET_KEY = process.env.SECRET_KEY;

class ChatSocket {
  constructor(server) {
    this.wss = new WebSocketServer({ server });
    this.rooms = new Map();

    this.wss.on("connection", (ws, req) => {
      const urlParts = req.url.split("?");
      let path = urlParts[0] || "";
      const queryString = urlParts[1] || "";
      const queryParams = new URLSearchParams(queryString);

      // 兼容 /ws/{circleId} 前缀：便于通过 vite / nginx 反向代理，
      // 手机端只需访问前端同源端口，不必直连后端 3001
      if (path.startsWith("/ws/")) {
        path = path.slice(3);
      }

      const circleId = path.slice(1);
      const token = queryParams.get("token");

      if (!circleId) {
        logger.logWarn("WebSocket连接失败: 未提供圈子ID");
        ws.close(4001, "未提供圈子ID");
        return;
      }

      if (!token) {
        logger.logWarn(`圈子 ${circleId} 连接失败: 未提供token`);
        ws.close(4001, "未提供token");
        return;
      }

      let decoded;
      try {
        decoded = jwt.verify(token, SECRET_KEY);
      } catch (error) {
        logger.logWarn(
          `圈子 ${circleId} 连接失败: token无效 - ${error.message}`
        );
        ws.close(4001, "token无效");
        return;
      }

      const clientId =
        Date.now().toString(36) + Math.random().toString(36).substr(2, 5);

      if (!this.rooms.has(circleId)) {
        this.rooms.set(circleId, {
          clients: new Map(),
          users: new Map(),
          created: new Date().toISOString()
        });
        logger.logInfo(`创建新圈子: ${circleId}`);
      }

      const room = this.rooms.get(circleId);

      ws.circleId = circleId;
      ws.userId = String(decoded.id);
      ws.username = decoded.username;
      ws.nickname = decoded?.nickname || decoded.username;
      ws.id = decoded.id;

      room.clients.set(ws, {
        id: clientId,
        userId: ws.userId,
        username: decoded.username,
        nickname: ws.nickname,
        circleId: circleId,
        connectedAt: new Date().toISOString(),
        sendTime: new Date().toISOString()
      });

      // 单端登录：同一账号在同一圈子的在线记录只保留最新连接
      const previous = room.users.get(ws.userId);
      const isFirstConnection = !previous;

      room.users.set(ws.userId, {
        id: ws.userId,
        username: ws.username,
        nickname: ws.nickname,
        ws
      });

      if (previous) {
        this.send(previous.ws, {
          type: "kicked",
          content: "账号已在其他地方登录",
          circleId: circleId,
          timestamp: new Date().toISOString()
        });
        previous.ws.close(4002, "账号已在其他地方登录");
        logger.logInfo(
          `圈子 ${circleId} 账号 ${decoded.username} 重复登录，已断开旧连接`
        );
      }

      logger.logInfo(
        `圈子 ${circleId} 新连接: ${decoded.username}, 当前在线人数: ${room.users.size}`
      );

      this.send(ws, {
        type: "connected",
        message: "连接成功",
        circleId: circleId,
        username: decoded.username,
        nickname: ws.nickname,
        userCount: room.users.size,
        timestamp: new Date().toISOString()
      });

      if (isFirstConnection) {
        this.broadcastSystem(circleId, `${ws.nickname} 加入了聊天`);
      }
      this.updateUserList(circleId);

      ws.on("message", data => {
        try {
          const message = JSON.parse(data);
          const currentCircleId = ws.circleId;
          const room = this.rooms.get(currentCircleId);

          if (!room) {
            this.send(ws, {
              type: "error",
              content: "圈子不存在",
              timestamp: new Date().toISOString()
            });
            return;
          }

          switch (message.type) {
            case "message":
              const content = message.content?.trim();
              if (!content) return;

              const chatMessage = {
                type: "message",
                id: Date.now().toString(),
                userId: ws.id,
                username: ws.username,
                nickname: ws.nickname,
                content: content,
                circleId: currentCircleId,
                timestamp: new Date().toISOString()
              };

              this.broadcastAll(currentCircleId, chatMessage);
              logger.logInfo(
                `圈子 ${currentCircleId} [${ws.nickname}] ${content.substring(
                  0,
                  30
                )}...`
              );
              break;

            case "typing":
              this.broadcast(
                currentCircleId,
                {
                  type: "typing",
                  username: ws.username,
                  nickname: ws.nickname,
                  isTyping: message.isTyping || false,
                  circleId: currentCircleId,
                  timestamp: new Date().toISOString()
                },
                ws
              );
              break;

            case "ping":
              this.send(ws, {
                type: "pong",
                circleId: currentCircleId,
                timestamp: new Date().toISOString()
              });
              break;

            default:
              logger.logWarn(
                `圈子 ${currentCircleId} 未知消息类型: ${message.type}`
              );
          }
        } catch (error) {
          logger.logError("消息解析错误:", error);
          this.send(ws, {
            type: "error",
            content: "消息格式错误",
            timestamp: new Date().toISOString()
          });
        }
      });

      ws.on("close", (code, reason) => {
        const circleId = ws.circleId;
        const room = this.rooms.get(circleId);

        if (room) {
          const clientInfo = room.clients.get(ws);
          const current = room.users.get(ws.userId);
          // 只有当前注册的连接才是该账号的在线会话，被顶替的旧连接不重复广播离开
          const isCurrentConnection = current && current.ws === ws;

          if (clientInfo) {
            room.clients.delete(ws);
          }

          if (isCurrentConnection) {
            room.users.delete(ws.userId);
            this.broadcastSystem(
              circleId,
              `${ws?.nickname || ws.username} 离开了聊天`
            );
            this.updateUserList(circleId);
            logger.logInfo(`圈子 ${circleId} 用户 ${ws.username} 断开连接`);
          } else if (clientInfo) {
            logger.logInfo(
              `圈子 ${circleId} 用户 ${ws.username} 的旧连接已断开(code: ${code})`
            );
          }

          if (room.clients.size === 0) {
            setTimeout(() => {
              if (room.clients.size === 0) {
                this.rooms.delete(circleId);
                logger.logInfo(`清理空圈子: ${circleId}`);
              }
            }, 5000);
          }
        }
      });

      ws.on("error", error => {
        logger.logError(`圈子 ${ws.circleId} WebSocket错误:`, error);
      });
    });

    setInterval(() => {
      for (const [circleId, room] of this.rooms) {
        if (room.clients.size === 0) {
          this.rooms.delete(circleId);
          logger.logInfo(`定时清理空圈子: ${circleId}`);
        }
      }
    }, 5 * 60 * 1000);
  }

  send(ws, message) {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  broadcast(circleId, message, sender) {
    const room = this.rooms.get(circleId);
    if (!room) return;

    const data = JSON.stringify(message);
    room.clients.forEach((clientInfo, ws) => {
      if (ws !== sender && ws.readyState === ws.OPEN) {
        ws.send(data);
      }
    });
  }

  broadcastAll(circleId, message) {
    const room = this.rooms.get(circleId);
    if (!room) return;

    const data = JSON.stringify(message);
    room.clients.forEach((clientInfo, ws) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(data);
      }
    });
  }

  broadcastSystem(circleId, content) {
    this.broadcastAll(circleId, {
      type: "system",
      content: content,
      circleId: circleId,
      timestamp: new Date().toISOString()
    });
  }

  updateUserList(circleId) {
    const room = this.rooms.get(circleId);
    if (!room) return;

    const userList = Array.from(room.users.values()).map(user => ({
      id: user.id,
      username: user.username,
      nickname: user.nickname
    }));

    this.broadcastAll(circleId, {
      type: "userList",
      users: userList,
      circleId: circleId,
      count: userList.length,
      timestamp: new Date().toISOString()
    });
  }

  closeAll() {
    this.wss.clients.forEach(ws => {
      ws.close(1000, "服务器正在关闭");
    });
  }
}

export default ChatSocket;
