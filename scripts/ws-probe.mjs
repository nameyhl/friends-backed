import dotenv from "dotenv";
dotenv.config({ path: ".env.development" });
import jwt from "jsonwebtoken";
import mysql from "mysql2/promise";
import { WebSocket } from "ws";

const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT
});
const [rows] = await conn.query(
  `SELECT uc.userId AS userId, uc.circleId AS circleId, u.username AS username, u.nickname AS nickname
   FROM user_circle uc JOIN user u ON u.id = uc.userId
   WHERE uc.isDelete = 0 AND u.isDelete = 0 LIMIT 1`
);
const { userId, circleId, username, nickname } = rows[0];
const token = jwt.sign({ id: userId, username, nickname }, process.env.SECRET_KEY, { expiresIn: "1d" });
await conn.end();

function probe(label, url) {
  return new Promise(resolve => {
    const ws = new WebSocket(url);
    const timer = setTimeout(() => {
      console.log(`${label} ❌ 5s 内无响应`);
      try { ws.terminate(); } catch (error) {}
      resolve(false);
    }, 5000);

    ws.on("message", raw => {
      const data = JSON.parse(raw.toString());
      if (data.type === "connected") {
        console.log(`${label} ✅ connected, 在线 ${data.users?.length ?? "?"} 人`);
        clearTimeout(timer);
        ws.close();
        resolve(true);
      }
    });
    ws.on("error", error => {
      console.log(`${label} ❌ ${error.message}`);
      clearTimeout(timer);
      resolve(false);
    });
    ws.on("close", code => {
      if (code === 4001) {
        console.log(`${label} ❌ 服务端拒绝(4001)，token/圈子不合法`);
        clearTimeout(timer);
        resolve(false);
      }
    });
  });
}

console.log(`账号=${username} circle=${circleId}`);
await probe("① 直连后端 3001  ", `ws://localhost:3001/${circleId}?token=${token}`);
await probe("② 后端 /ws 前缀  ", `ws://localhost:3001/ws/${circleId}?token=${token}`);
await probe("③ vite 同源代理   ", `ws://localhost:5175/ws/${circleId}?token=${token}`);
process.exit(0);
