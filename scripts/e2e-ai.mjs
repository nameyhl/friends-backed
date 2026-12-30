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
  port: process.env.DB_PORT
});

const [rows] = await conn.query(
  `SELECT uc.userId AS userId, uc.circleId AS circleId, u.username AS username
   FROM user_circle uc JOIN user u ON u.id = uc.userId
   WHERE uc.isDelete = 0 AND u.isDelete = 0 LIMIT 1`
);
const { userId, circleId, username } = rows[0];
const token = jwt.sign({ id: userId, username }, process.env.SECRET_KEY, { expiresIn: "1d" });
const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${token}`,
  "x-circle-id": circleId
};

async function stream(path, body) {
  const t0 = Date.now();
  const res = await fetch(`${BASE}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  const text = await res.text();
  const elapsed = Date.now() - t0;
  const frames = text
    .split("\n")
    .filter(line => line.startsWith("data: "))
    .map(line => line.slice(6).trim())
    .filter(item => item && item !== "[DONE]")
    .map(item => {
      try {
        return JSON.parse(item);
      } catch (error) {
        return { raw: item };
      }
    });
  console.log(`   [${path} ${elapsed}ms]`);
  return frames;
}

const buildAnswers = (fields, round) => {
  const answers = {};
  for (const field of fields || []) {
    if (field.type === "datetime") {
      answers[field.key] = /end/i.test(field.key) ? "2026-11-21 21:00" : "2026-11-21 19:00";
    } else if (field.type === "number") {
      answers[field.key] = 4;
    } else if (field.type === "member_select" || field.type === "select") {
      answers[field.key] = field.options?.[0]?.value;
    } else if (field.type === "multi_select") {
      answers[field.key] = field.options?.length ? [field.options[0].value] : [];
    } else if (/invite/i.test(field.key)) {
      answers[field.key] = ""; // 邀请人留空
    } else if (/location|place|address/i.test(field.key)) {
      answers[field.key] = "海底捞(春熙路店)";
    } else if (/name|title/i.test(field.key)) {
      answers[field.key] = "老友聚餐";
    } else {
      answers[field.key] = "无";
    }
  }
  return answers;
};

const r1 = await stream("/aiChat/stream", { userMessage: "帮我创建一个活动", history: [] });
let clarify = r1.find(f => f.type === "clarify");
const sessionId = clarify?.sessionId;
console.log("① 首轮:", r1.map(f => f.type || "chunk").join(","), "|", clarify?.question);

let round = 1;
let action = null;
while (clarify && round <= 4 && !action) {
  const answers = buildAnswers(clarify.fields, round);
  const frames = await stream("/aiChat/resume", {
    sessionId,
    clarifyId: clarify.clarifyId,
    answers
  });
  const types = frames.map(f => f.type || "chunk").join(",");
  const text = frames.filter(f => f.chunk).map(f => f.chunk).join("");
  console.log(`② 第${round + 1}轮 → ${types}`);
  if (text) console.log("   正文:", text.replace(/\s+/g, " ").slice(0, 100));

  action = frames.find(f => f.type === "action") || action;
  const next = frames.find(f => f.type === "clarify");
  if (next) console.log("   再问:", next.question, "| 字段:", next.fields.map(f => `${f.key}(${f.type})`).join(","));

  const err = frames.find(f => f.type === "error");
  if (err) {
    console.log("   错误:", err.content);
    break;
  }
  if (!next) break;
  clarify = next;
  round += 1;
}

if (action) {
  console.log("③ 活动卡 actionType =", action.actionType, "| needConfirm =", action.needConfirm);
  console.log("   payload =", JSON.stringify(action.payload));
  const [act] = await conn.query("SELECT type, status, JSON_LENGTH(payload) AS p FROM ai_action WHERE id = ?", [action.actionId]);
  console.log("   ai_action 落库 =", act[0]);
}

const [sess] = await conn.query("SELECT status, iteration FROM ai_chat_session WHERE id = ?", [sessionId]);
console.log("④ 会话最终状态 =", sess[0]);

await conn.end();
process.exit(0);
