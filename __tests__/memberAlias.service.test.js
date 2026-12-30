import { jest } from "@jest/globals";
import {
  buildEntries,
  scoreEntry,
  decideMatch,
  MIN_SCORE,
  AMBIGUOUS_GAP
} from "../services/memberAlias.service.js";
import { normalizeName, editDistance } from "../utils/memberName.js";

const members = [
  { userId: "u1", nickname: "张三", username: "zhangsan", avatar: "a1.png", joinedAt: "2024-03-01 10:00:00" },
  { userId: "u2", nickname: "张伟", username: "zhangwei", avatar: "a2.png", joinedAt: "2025-08-01 10:00:00" },
  { userId: "u3", nickname: "李四", username: "lisi", avatar: null, joinedAt: "2023-01-01 10:00:00" }
];

const aliases = [
  {
    id: "al1",
    circleId: "c1",
    userId: "u1",
    alias: "小张",
    normalized: "小张",
    pinyin: "",
    initials: "",
    createdBy: "u9",
    hitCount: 3
  },
  {
    id: "al2",
    circleId: "c1",
    userId: "u2",
    alias: "小张",
    normalized: "小张",
    pinyin: "",
    initials: "",
    createdBy: "u8",
    hitCount: 0
  }
];

describe("memberName 工具", () => {
  test("归一化：去空格、全角转半角、小写", () => {
    expect(normalizeName(" 小　张 ")).toBe("小张");
    expect(normalizeName("ＺＨＡＮＧ")).toBe("zhang");
  });

  test("编辑距离容错一位错别字", () => {
    expect(editDistance("张三", "张二")).toBe(1);
    expect(editDistance("张三", "张三")).toBe(0);
    expect(editDistance("张三", "李四四四")).toBeGreaterThan(1);
  });
});

describe("评分与歧义判定", () => {
  test("命中别名 100 分，并叠加历史命中（上限 10）", () => {
    const entries = buildEntries(members, aliases);
    const target = entries.find(item => item.userId === "u1");
    const result = scoreEntry("小张", "", target, null);
    expect(result.score).toBe(100 + 3);
    expect(result.hitType).toBe("alias");
  });

  test("私人别名（createdBy 为当前用户）+15", () => {
    const entries = buildEntries(members, aliases);
    const mine = aliases.map(item => ({ ...item, id: "x", userId: "u1", createdBy: "u1" }));
    const target = buildEntries(members, mine).find(item => item.userId === "u1");
    const result = scoreEntry("小张", "", target, "u1");
    expect(result.score).toBe(100 + 15 + 3);
    expect(entries.length).toBe(3);
  });

  test("昵称完全相等 90 分", () => {
    const entries = buildEntries(members, []);
    const target = entries.find(item => item.userId === "u1");
    expect(scoreEntry("张三", "", target).score).toBe(90);
    expect(scoreEntry("zhangsan", "", target).score).toBe(80);
  });

  test("两个人都叫小张 → 判为歧义", () => {
    const entries = buildEntries(members, aliases);
    const scored = entries
      .map(entry => {
        const result = scoreEntry("小张", "", entry, null);
        return result ? { userId: entry.userId, score: result.score } : null;
      })
      .filter(Boolean);

    const decision = decideMatch(scored);
    expect(decision.ambiguous).toBe(true);
    expect(decision.matched).toHaveLength(0);
    expect(decision.candidates.map(item => item.userId).sort()).toEqual(["u1", "u2"]);
    expect(decision.topGap).toBeLessThan(AMBIGUOUS_GAP);
  });

  test("只有一个人命中 → 唯一结果", () => {
    const entries = buildEntries(members, [aliases[0]]);
    const scored = entries
      .map(entry => {
        const result = scoreEntry("小张", "", entry, null);
        return result ? { userId: entry.userId, score: result.score } : null;
      })
      .filter(Boolean);

    const decision = decideMatch(scored);
    expect(decision.ambiguous).toBe(false);
    expect(decision.matched).toHaveLength(1);
    expect(decision.matched[0].userId).toBe("u1");
  });

  test("低于阈值视为未命中", () => {
    const decision = decideMatch([{ userId: "u9", score: MIN_SCORE - 1 }]);
    expect(decision.matched).toHaveLength(0);
    expect(decision.ambiguous).toBe(false);
  });

  test("分差大于阈值时按最高分唯一命中，但候选仍返回", () => {
    const decision = decideMatch([
      { userId: "u1", score: 100 },
      { userId: "u2", score: 70 }
    ]);
    expect(decision.ambiguous).toBe(false);
    expect(decision.matched[0].userId).toBe("u1");
    expect(decision.candidates).toHaveLength(2);
  });
});

describe("MemberAliasService.resolve", () => {
  test("歧义时返回候选与区分线索", async () => {
    const MemberAliasService = (await import("../services/memberAlias.service.js")).default;
    const service = new MemberAliasService();
    service.dao.listCircleMembers = jest.fn().mockResolvedValue(members);
    service.dao.listByCircle = jest.fn().mockResolvedValue(aliases);
    service.dao.countSharedActivities = jest.fn().mockResolvedValue({ u1: 3, u2: 1 });

    const result = await service.resolve("c1", "小张", { userId: "u1" });
    expect(result.ambiguous).toBe(true);
    expect(result.candidates).toHaveLength(2);
    expect(result.candidates[0].hint).toContain("一起参加过");
    expect(result.candidateIds).toEqual(expect.arrayContaining(["u1", "u2"]));
  });

  test("空称呼直接报错", async () => {
    const MemberAliasService = (await import("../services/memberAlias.service.js")).default;
    const service = new MemberAliasService();
    await expect(service.resolve("c1", "   ")).rejects.toThrow("称呼不能为空");
  });
});
