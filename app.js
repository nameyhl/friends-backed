import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
// 获取当前文件目录（ES模块需要）
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// 加载环境变量
const env = process.env.NODE_ENV || "development";
const envPath = resolve(__dirname, `.env.${env}`);

dotenv.config({ path: envPath });

// 使用自执行异步函数来支持动态导入
(async () => {
  const express = await import("express");
  const cors = await import("cors");

  // 环境变量加载完成后再动态导入路由
  const LoggerConfig = (await import("./configs/logger.config.js")).default;
  const logger = new LoggerConfig();

  const appRoute = (await import("./routes/app.js")).default;

  const app = express.default();
  const port = process.env.PORT || 3000;

  // 中间件
  app.use(cors.default());
  app.use(express.default.json());
  app.use(express.default.urlencoded({ extended: true }));

  // 静态文件服务 - 提供上传文件的访问
  const uploadDir = resolve(__dirname, process.env.UPLOAD_DIR || "./uploads");
  app.use("/uploads", express.default.static(uploadDir));

  // 路由
  app.get("/health", (req, res) => {
    res.send("Hello, Friends Backend!");
  });
  app.use("/api", appRoute);

  const server = app.listen(port, () => {
    console.log(`当前环境: ${env}`);
    console.log(`所有环境变量:`, {
      NODE_ENV: process.env.NODE_ENV,
      PORT: process.env.PORT
    });

    logger.logInfo(`Server is running on port ${port}`);
  });

  const ChatSocket = (await import("./sockets/chat.socket.js")).default;
  new ChatSocket(server);
  logger.logInfo(`WebSocket server initialized`);
})();
