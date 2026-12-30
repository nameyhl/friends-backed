import dotenv from "dotenv";
dotenv.config({ path: ".env.development" });
import jwt from "jsonwebtoken";
import mysql from "mysql2/promise";

const BASE = "http://localhost:3001/api";
const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT,
  multipleStatements: true
});

const [rows] = await conn.query(
  `SELECT uc.userId AS userId, uc.circleId AS circleId, u.username AS username
   FROM user_circle uc JOIN user u ON u.id = uc.userId
   WHERE uc.isDelete = 0 AND u.isDelete = 0 LIMIT 1`
);
const { userId, circleId, username } = rows[0];
const token = jwt.sign({ id: userId, username }, process.env.SECRET_KEY, { expiresIn: "1d" });

// 取一个最近生成、仍 pending 的活动提案
const [pending] = await conn.query(
  `SELECT id, payload FROM ai_action
   WHERE userId = ? AND circleId = ? AND type = 'create_activity' AND status = 'pending'
   ORDER BY createdAt DESC LIMIT 1`,
  [userId, circleId]
);
if (!pending.length) {
  console.log("没有 pending 的活动提案，先跑 e2e-ai.mjs");
  process.exit(1);
}
const actionId = pending[0].id;
console.log("待确认提案:", actionId, JSON.stringify(pending[0].payload).slice(0, 120));

// 确认创建：body 为空，只带 x-ai-action-id（与前端 ActionCard 一致）
const res = await fetch(`${BASE}/activity/create`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    "x-circle-id": circleId,
    "x-ai-action-id": actionId
  },
  body: JSON.stringify({})
});
const body = await res.json().catch(() => ({}));
console.log("创建接口 status =", res.status, "| code =", body.code, "| msg =", body.message || body.msg);
const created = body.data || {};

const [act] = await conn.query(
  `SELECT id, name, startTime, endTime, location, locationLngLat, type, invitees, circleId, creator
   FROM activity WHERE id = ?`,
  [created.id || ""]
);
console.log("activity 落库:", act[0]);

const [ua] = await conn.query("SELECT COUNT(*) AS n FROM user_activity WHERE activityId = ?", [created.id || ""]);
console.log("user_activity 条数 =", ua[0].n);

const [pt] = await conn.query("SELECT COUNT(*) AS n FROM circle_map WHERE sourceId = ?", [created.id || ""]);
console.log("地图点位条数 =", pt[0].n);

const [ai] = await conn.query("SELECT status, entityId FROM ai_action WHERE id = ?", [actionId]);
console.log("ai_action 状态 =", ai[0]);

// 清理本次测试产生的数据（软删，保持与业务一致）
if (created.id) {
  await conn.query("UPDATE activity SET isDelete = 1 WHERE id = ?", [created.id]);
  await conn.query("UPDATE user_activity SET isDelete = 1 WHERE activityId = ?", [created.id]);
  await conn.query("UPDATE circle_map SET isDelete = 1 WHERE sourceId = ?", [created.id]);
  console.log("已清理测试活动:", created.id);
}

await conn.end();
process.exit(0);
