/**
 * M7 活动能力端到端测试（报名 / 取消 / 删除 / 创建人默认入组）
 *
 * 注意：按 .trae/rules/backend.md「删除规范」，业务代码不做物理删除；
 * 本脚本为一次性测试数据清理，末尾对 circle_announcement 使用 DELETE FROM，
 * 属规则允许的「脚本例外」，请勿复制到业务代码。
 */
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

// 找一个至少 3 个成员的圈子，取前两位分别当「发起人」和「报名人」
const [circles] = await conn.query(
  `SELECT circleId, COUNT(*) n FROM user_circle
   WHERE isDelete = 0 GROUP BY circleId HAVING n >= 2 ORDER BY n DESC LIMIT 1`
);
if (!circles.length) {
  console.log("没有多成员圈子，跳过");
  process.exit(1);
}
const circleId = circles[0].circleId;
const [members] = await conn.query(
  `SELECT uc.userId, u.username, u.nickname FROM user_circle uc
   JOIN user u ON u.id = uc.userId
   WHERE uc.circleId = ? AND uc.isDelete = 0 LIMIT 3`,
  [circleId]
);
const creator = members[0];
const joiner = members[1];
const sign = (user) =>
  jwt.sign({ id: user.userId, username: user.username, nickname: user.nickname }, process.env.SECRET_KEY, {
    expiresIn: "1d"
  });
const headersOf = (user) => ({
  "Content-Type": "application/json",
  Authorization: `Bearer ${sign(user)}`,
  "x-circle-id": circleId
});

console.log(`圈子=${circleId}`);
console.log(`发起人=${creator.nickname || creator.username} | 报名人=${joiner.nickname || joiner.username}`);

const request = async (method, path, user, body, extraHeaders = {}) => {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...headersOf(user), ...extraHeaders },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, code: json.code, message: json.message || json.msg, data: json.data };
};

// ① 创建活动：只邀请 joiner，验证发起人被自动加入
const created = await request("POST", "/activity/create", creator, {
  name: "M7 测试活动",
  startTime: "2026-11-25 19:00",
  endTime: "2026-11-25 21:00",
  location: "测试地点",
  locationLngLat: "104.0767,30.6536",
  type: "聚餐",
  detail: "自动化测试",
  invitees: [joiner.userId]
});
console.log("① 创建:", created.status, created.message || "");
const activityId = created.data?.id;
if (!activityId) {
  await conn.end();
  process.exit(1);
}
const [inviteRows] = await conn.query(
  "SELECT userId FROM user_activity WHERE activityId = ? AND isDelete = 0",
  [activityId]
);
const ids = inviteRows.map((r) => r.userId);
console.log("   参与人:", ids.map((id) => (id === creator.userId ? "发起人" : id === joiner.userId ? "被邀请人" : id)).join(","));
console.log("   发起人已自动加入:", ids.includes(creator.userId));

// ② 再建一个不邀请任何人的活动，让 joiner 报名
const open = await request("POST", "/activity/create", creator, {
  name: "M7 开放报名活动",
  startTime: "2026-11-26 19:00",
  endTime: "2026-11-26 21:00",
  location: "测试地点2",
  locationLngLat: "104.0767,30.6536",
  invitees: []
});
const openId = open.data?.id;
const before = await conn.query("SELECT COUNT(*) n FROM user_activity WHERE activityId = ? AND isDelete = 0", [openId]);
console.log("② 开放活动创建:", open.status, "| 初始参与人:", before[0][0].n);

const joined = await request("POST", `/activity/${openId}/join`, joiner);
const after = await conn.query("SELECT COUNT(*) n FROM user_activity WHERE activityId = ? AND isDelete = 0", [openId]);
console.log("   报名:", joined.status, joined.message || "", "| 报名后参与人:", after[0][0].n);

const joinAgain = await request("POST", `/activity/${openId}/join`, joiner);
const again = await conn.query("SELECT COUNT(*) n FROM user_activity WHERE activityId = ? AND isDelete = 0", [openId]);
console.log("   重复报名:", joinAgain.status, "| 参与人仍为:", again[0][0].n);

// ③ 非发起人取消应被拒
const deny = await request("POST", `/activity/${openId}/cancel`, joiner, { reason: "试试" });
console.log("③ 非发起人取消:", deny.status, deny.message || "");

// ④ 发起人取消 → 公告
const canceled = await request("POST", `/activity/${activityId}/cancel`, creator, { reason: "临时有事" });
console.log("④ 取消:", canceled.status, canceled.message || "", "| 公告:", canceled.data?.announcement || "(无)");
const [st] = await conn.query("SELECT status, canceledAt FROM activity WHERE id = ?", [activityId]);
console.log("   activity.status =", st[0]);
const [ann] = await conn.query(
  "SELECT content FROM circle_announcement WHERE circleId = ? AND isDelete = 0 ORDER BY createdAt DESC LIMIT 1",
  [circleId]
);
console.log("   圈子最新公告:", ann[0]?.content || "(无)");

// ⑤ 已取消活动不能报名
const joinCancelled = await request("POST", `/activity/${activityId}/join`, joiner);
console.log("⑤ 已取消后报名:", joinCancelled.status, joinCancelled.message || "");

// ⑥ 删除活动 → 活动/参与关系/点位联动
const deleted = await request("DELETE", `/activity/${activityId}`, creator);
console.log("⑥ 删除:", deleted.status, deleted.message || "");
const [del] = await conn.query("SELECT isDelete FROM activity WHERE id = ?", [activityId]);
const [delUa] = await conn.query("SELECT COUNT(*) n FROM user_activity WHERE activityId = ? AND isDelete = 0", [activityId]);
const [delPt] = await conn.query("SELECT COUNT(*) n FROM circle_map WHERE sourceId = ? AND isDelete = 0", [activityId]);
console.log("   activity.isDelete =", del[0]?.isDelete, "| 剩余参与关系 =", delUa[0].n, "| 剩余点位 =", delPt[0].n);

// 清理
await conn.query("UPDATE activity SET isDelete = 1 WHERE id IN (?, ?)", [activityId, openId]);
await conn.query("UPDATE user_activity SET isDelete = 1 WHERE activityId IN (?, ?)", [activityId, openId]);
await conn.query("UPDATE circle_map SET isDelete = 1 WHERE sourceId IN (?, ?)", [activityId, openId]);
await conn.query("DELETE FROM circle_announcement WHERE content LIKE '活动「M7%'");
console.log("已清理测试数据");

await conn.end();
process.exit(0);
