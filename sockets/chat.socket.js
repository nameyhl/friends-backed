import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import LoggerConfig from "../configs/logger.config.js";

const logger = new LoggerConfig();
const SECRET_KEY = process.env.SECRET_KEY;

class ChatSocket {
  constructor(server) {
    this.io = new Server(server, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"]
      }
    });

    this.setupHandlers();
  }

  setupHandlers() {
    this.io.on("connection", (socket) => {
      logger.logInfo(`WebSocket 连接建立: ${socket.id}`);

      socket.on("authenticate", async (data) => {
        try {
          const { token } = data;
          if (!token) {
            socket.emit("auth_error", { message: "未提供token" });
            socket.disconnect();
            return;
          }

          const decoded = jwt.verify(token, SECRET_KEY);
          socket.userId = decoded.id;
          socket.username = decoded.username;

          logger.logInfo(`用户 ${decoded.username} 认证成功，socketId: ${socket.id}`);
          socket.emit("auth_success", { userId: decoded.id, username: decoded.username });
        } catch (error) {
          logger.logError(`认证失败: ${error.message}`);
          socket.emit("auth_error", { message: "token无效" });
          socket.disconnect();
        }
      });

      socket.on("join_circle", (data) => {
        try {
          if (!socket.userId) {
            socket.emit("error", { message: "请先认证" });
            return;
          }

          const { circleId } = data;
          if (!circleId) {
            socket.emit("error", { message: "circleId不能为空" });
            return;
          }

          socket.join(circleId);
          logger.logInfo(`用户 ${socket.username} 加入圈子: ${circleId}`);
          socket.emit("join_success", { circleId });
        } catch (error) {
          logger.logError(`加入圈子失败: ${error.message}`);
          socket.emit("error", { message: error.message });
        }
      });

      socket.on("leave_circle", (data) => {
        try {
          if (!socket.userId) {
            socket.emit("error", { message: "请先认证" });
            return;
          }

          const { circleId } = data;
          if (!circleId) {
            socket.emit("error", { message: "circleId不能为空" });
            return;
          }

          socket.leave(circleId);
          logger.logInfo(`用户 ${socket.username} 离开圈子: ${circleId}`);
          socket.emit("leave_success", { circleId });
        } catch (error) {
          logger.logError(`离开圈子失败: ${error.message}`);
          socket.emit("error", { message: error.message });
        }
      });

      socket.on("send_message", (data) => {
        try {
          if (!socket.userId) {
            socket.emit("error", { message: "请先认证" });
            return;
          }

          const { circleId, content } = data;
          if (!circleId || !content) {
            socket.emit("error", { message: "circleId和content不能为空" });
            return;
          }

          const message = {
            circleId,
            userId: socket.userId,
            username: socket.username,
            content,
            timestamp: new Date().toISOString()
          };

          this.io.to(circleId).emit("receive_message", message);
          logger.logInfo(`用户 ${socket.username} 在圈子 ${circleId} 发送消息: ${content}`);
        } catch (error) {
          logger.logError(`发送消息失败: ${error.message}`);
          socket.emit("error", { message: error.message });
        }
      });

      socket.on("disconnect", () => {
        logger.logInfo(`WebSocket 连接断开: ${socket.id}`);
      });
    });
  }

  getIO() {
    return this.io;
  }
}

export default ChatSocket;