import { v4 as uuidv4 } from "uuid";
import MemberAliasDao from "../dao/memberAlias.dao.js";
import BizError, { BIZ } from "../configs/errors.js";
import { normalizeName, editDistance, toPinyin } from "../utils/memberName.js";

/** 低于该分数视为未命中 */
export const MIN_SCORE = 60;
/** 前两名分差小于该值视为歧义，必须让用户选择 */
export const AMBIGUOUS_GAP = 10;
/** 单次返回候选上限 */
const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 10;

/**
 * 把成员 + 别名聚合成「一人一条」的候选人结构
 * @param {Array} members 圈子成员（含 nickname / username / avatar / joinedAt）
 * @param {Array} aliases 别名行
 */
export function buildEntries(members = [], aliases = []) {
  const map = new Map();
  for (const member of members) {
    map.set(member.userId, {
      userId: member.userId,
      nickname: member.nickname || "",
      username: member.username || "",
      avatar: member.avatar || null,
      joinedAt: member.joinedAt || null,
      aliases: []
    });
  }
  for (const alias of aliases) {
    const entry = map.get(alias.userId);
    if (!entry) continue;
    entry.aliases.push({
      alias: alias.alias || "",
      normalized: alias.normalized || normalizeName(alias.alias),
      pinyin: alias.pinyin || "",
      initials: alias.initials || "",
      createdBy: alias.createdBy || null,
      hitCount: Number(alias.hitCount) || 0
    });
  }
  return Array.from(map.values());
}

/**
 * 给单个候选人打分（纯函数，便于单测）
 * @param {string} queryNorm 归一化后的输入
 * @param {string} queryPinyin 输入的拼音全拼（可为空）
 * @param {*} entry 候选人
 * @param {*} currentUserId 当前用户（私人别名加权）
 * @returns {{score:number, hitType:string, hitText:string}|null}
 */
export function scoreEntry(queryNorm, queryPinyin, entry, currentUserId = null) {
  if (!queryNorm || !entry) return null;

  let best = 0;
  let hitType = "";
  let hitText = "";
  let ownerBonus = 0;
  let hitBonus = 0;

  const consider = (score, type, text) => {
    if (score > best) {
      best = score;
      hitType = type;
      hitText = text;
    }
  };

  for (const item of entry.aliases) {
    if (item.normalized && item.normalized === queryNorm) {
      consider(100, "alias", item.alias);
      if (currentUserId && item.createdBy === currentUserId) ownerBonus = 15;
    }
    if (item.pinyin && item.pinyin === queryNorm) consider(75, "pinyin", item.alias);
    if (queryPinyin && item.pinyin && item.pinyin === queryPinyin) consider(75, "pinyin", item.alias);
    if (item.initials && item.initials === queryNorm && queryNorm.length >= 2) {
      consider(70, "initials", item.alias);
    }
    if (
      item.normalized &&
      item.normalized.length > queryNorm.length &&
      item.normalized.startsWith(queryNorm) &&
      queryNorm.length >= 2
    ) {
      consider(60, "prefix", item.alias);
    }
    if (item.hitCount) hitBonus = Math.max(hitBonus, Math.min(item.hitCount, 10));
  }

  const nicknameNorm = normalizeName(entry.nickname);
  const usernameNorm = normalizeName(entry.username);

  if (nicknameNorm && nicknameNorm === queryNorm) consider(90, "nickname", entry.nickname);
  if (usernameNorm && usernameNorm === queryNorm) consider(80, "username", entry.username);
  if (
    nicknameNorm &&
    nicknameNorm !== queryNorm &&
    nicknameNorm.includes(queryNorm) &&
    queryNorm.length >= 2
  ) {
    consider(55, "contains", entry.nickname);
  }
  if (queryNorm.length >= 3) {
    for (const text of [nicknameNorm, usernameNorm]) {
      if (text && text.length >= 2 && editDistance(text, queryNorm) === 1) {
        consider(45, "fuzzy", text);
      }
    }
  }

  if (best === 0) return null;
  return { score: best + ownerBonus + hitBonus, hitType, hitText, bonus: ownerBonus + hitBonus };
}

/**
 * 依据分数决定是唯一命中还是歧义（纯函数）
 * @param {Array} scored 已打分的候选人
 * @param {number} limit 候选上限
 */
export function decideMatch(scored = [], limit = DEFAULT_LIMIT) {
  const size = Math.min(Math.max(Number(limit) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const ranked = scored
    .filter(item => item && item.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || String(a.userId).localeCompare(String(b.userId)));

  if (ranked.length === 0) {
    return { ambiguous: false, matched: [], candidates: [], topGap: null };
  }
  if (ranked.length === 1) {
    return { ambiguous: false, matched: [ranked[0]], candidates: ranked.slice(0, size), topGap: null };
  }

  const topGap = ranked[0].score - ranked[1].score;
  if (topGap >= AMBIGUOUS_GAP) {
    return { ambiguous: false, matched: [ranked[0]], candidates: ranked.slice(0, size), topGap };
  }
  return { ambiguous: true, matched: [], candidates: ranked.slice(0, size), topGap };
}

/**
 * 成员称呼解析：把「小张」解析成圈子内唯一 userId，命中多人时交回候选让用户选
 */
class MemberAliasService {
  constructor() {
    this.dao = new MemberAliasDao();
  }

  /**
   * @param {string} circleId 圈子ID
   * @param {string} rawName 用户原话里的称呼
   * @param {*} options { userId, limit }
   */
  async resolve(circleId, rawName, options = {}) {
    const query = normalizeName(rawName);
    if (!query) throw new BizError(BIZ.VALIDATION, "称呼不能为空");

    const [members, aliases] = await Promise.all([
      this.dao.listCircleMembers(circleId),
      this.dao.listByCircle(circleId)
    ]);

    const entries = buildEntries(members, options.useAlias === false ? [] : aliases);
    const { full } = await toPinyin(rawName);

    const scored = entries
      .map(entry => {
        const result = scoreEntry(query, full, entry, options.userId || null);
        if (!result) return null;
        return {
          userId: entry.userId,
          nickname: entry.nickname,
          username: entry.username,
          avatar: entry.avatar,
          joinedAt: entry.joinedAt,
          score: result.score,
          hitType: result.hitType,
          alias: result.hitType === "nickname" || result.hitType === "username" ? "" : result.hitText
        };
      })
      .filter(Boolean);

    const decision = decideMatch(scored, options.limit);

    const candidateIds = decision.candidates.map(item => item.userId);
    const shared = await this.dao.countSharedActivities(circleId, candidateIds);
    const withHint = decision.candidates.map(item => ({
      ...item,
      hint: this.buildHint(shared[item.userId] || 0, item.joinedAt)
    }));

    return {
      query: String(rawName || "").trim(),
      normalized: query,
      ambiguous: decision.ambiguous,
      matched: withHint.filter(item => decision.matched.some(m => m.userId === item.userId)),
      candidates: withHint,
      candidateIds,
      topGap: decision.topGap
    };
  }

  /**
   * 消歧线索：共同活动次数 + 加入年份（用户区分同名者的唯一依据）
   */
  buildHint(sharedCount, joinedAt) {
    const parts = [];
    parts.push(sharedCount > 0 ? `一起参加过 ${sharedCount} 次活动` : "暂无共同活动");
    if (joinedAt) {
      const date = new Date(joinedAt);
      if (!Number.isNaN(date.getTime())) {
        parts.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")} 加入`);
      }
    }
    return parts.join(" · ");
  }

  /**
   * 沉淀别名：用户选定后把「小张 → 张三」写进别名表
   * @param {*} params { circleId, userId, alias, createdBy }
   */
  async learn({ circleId, userId, alias, createdBy }) {
    const raw = String(alias || "").trim();
    const normalized = normalizeName(raw);
    if (!circleId || !userId || !normalized) return null;
    const { full, initials } = await toPinyin(raw);
    await this.dao.upsert({
      id: uuidv4(),
      circleId,
      userId,
      alias: raw.slice(0, 50),
      normalized,
      pinyin: full || null,
      initials: initials || null,
      source: "learned",
      createdBy: createdBy || null
    });
    return { alias: raw, normalized, userId };
  }

  /**
   * 批量沉淀：按「称呼 → 候选集」与用户最终选择求交集
   * @param {*} params { circleId, answers, memberQueries, createdBy }
   */
  async learnFromAnswers({ circleId, answers = {}, memberQueries = [], createdBy }) {
    const learned = [];
    for (const [fieldKey, value] of Object.entries(answers || {})) {
      const userIds = (Array.isArray(value) ? value : [value]).filter(Boolean).map(String);
      if (!userIds.length) continue;
      for (const query of memberQueries) {
        const hit = userIds.find(id => (query.candidateIds || []).includes(id));
        if (!hit) continue;
        const result = await this.learn({
          circleId,
          userId: hit,
          alias: query.name,
          createdBy
        });
        if (result) learned.push({ fieldKey, ...result });
      }
    }
    return learned;
  }

  /**
   * 展示某人的别名
   */
  async listAliases(circleId, userId) {
    return await this.dao.listByUser(circleId, userId);
  }
}

export default MemberAliasService;
