import { jest } from "@jest/globals";
import AiChatSessionService from "../services/aiChatSession.service.js";
import {
  normalizeFields,
  validateAnswers,
  MAX_FIELDS
} from "../services/aiClarify.service.js";

const future = () => "2099-01-01 00:00:00";
const past = () => "2020-01-01 00:00:00";

function makeSessionService() {
  const service = new AiChatSessionService();
  service.dao.transaction = jest.fn(async callback => callback({}));
  service.dao.saveResume = jest.fn().mockResolvedValue({ affectedRows: 1 });
  service.dao.findOwn = jest.fn().mockResolvedValue(null);
  service.clarifyDao.findById = jest.fn().mockResolvedValue({
    id: "cl1",
    sessionId: "s1",
    userId: "u1",
    status: "pending",
    expireAt: future(),
    fields: [{ key: "location", label: "地点", type: "text", required: true, options: [] }],
    meta: { memberQueries: [] }
  });
  service.clarifyDao.markAnswered = jest.fn().mockResolvedValue(1);
  service.clarifyDao.markSkipped = jest.fn().mockResolvedValue(1);
  service.clarifyDao.expireOne = jest.fn();
  return service;
}

const baseSession = {
  id: "s1",
  status: "active",
  expireAt: future(),
  iteration: 2,
  history: [
    { role: "system", content: "你是助手" },
    { role: "user", content: "帮我建个活动" },
    {
      role: "assistant",
      content: null,
      tool_calls: [
        { id: "call_1", type: "function", function: { name: "query_circle_context", arguments: "{}" } },
        { id: "call_2", type: "function", function: { name: "ask_user", arguments: "{}" } }
      ]
    }
  ],
  pendingCalls: [
    { id: "call_1", type: "function", function: { name: "query_circle_context", arguments: "{}" } },
    { id: "call_2", type: "function", function: { name: "ask_user", arguments: "{}" } }
  ],
  doneResults: { call_1: "{\"success\":true}" }
};

describe("AiChatSessionService.prepareResume", () => {
  test("按原 tool_calls 顺序整组重放：已执行的取缓存，未执行的取用户答案", async () => {
    const service = makeSessionService();
    service.dao.lockActive = jest.fn().mockResolvedValue(baseSession);

    const result = await service.prepareResume({
      sessionId: "s1",
      clarifyId: "cl1",
      userId: "u1",
      circleId: "c1",
      answers: { location: "海底捞" }
    });

    const tools = result.history.filter(item => item.role === "tool");
    expect(tools).toHaveLength(2);
    expect(tools[0].tool_call_id).toBe("call_1");
    expect(tools[0].content).toBe("{\"success\":true}");
    expect(tools[1].tool_call_id).toBe("call_2");
    expect(JSON.parse(tools[1].content).answers.location).toBe("海底捞");
    expect(result.iteration).toBe(2);
    expect(service.dao.saveResume).toHaveBeenCalledTimes(1);
  });

  test("重复提交返回 409", async () => {
    const service = makeSessionService();
    service.dao.lockActive = jest.fn().mockResolvedValue(baseSession);
    service.clarifyDao.markAnswered = jest.fn().mockResolvedValue(0);

    await expect(
      service.prepareResume({
        sessionId: "s1",
        clarifyId: "cl1",
        userId: "u1",
        circleId: "c1",
        answers: { location: "海底捞" }
      })
    ).rejects.toThrow("已提交");
  });

  test("必填项为空时拒绝并指出字段", async () => {
    const service = makeSessionService();
    service.dao.lockActive = jest.fn().mockResolvedValue(baseSession);

    await expect(
      service.prepareResume({
        sessionId: "s1",
        clarifyId: "cl1",
        userId: "u1",
        circleId: "c1",
        answers: {}
      })
    ).rejects.toThrow("地点");
    expect(service.clarifyDao.markAnswered).not.toHaveBeenCalled();
  });

  test("会话已过期返回提示", async () => {
    const service = makeSessionService();
    service.dao.lockActive = jest.fn().mockResolvedValue({ ...baseSession, expireAt: past() });

    await expect(
      service.prepareResume({
        sessionId: "s1",
        clarifyId: "cl1",
        userId: "u1",
        circleId: "c1",
        answers: {}
      })
    ).rejects.toThrow("已过期");
  });

  test("会话已关闭不允许再恢复", async () => {
    const service = makeSessionService();
    service.dao.lockActive = jest.fn().mockResolvedValue(null);
    service.dao.findOwn = jest.fn().mockResolvedValue({ ...baseSession, status: "closed" });

    await expect(
      service.prepareResume({
        sessionId: "s1",
        clarifyId: "cl1",
        userId: "u1",
        circleId: "c1",
        answers: {}
      })
    ).rejects.toThrow("已结束");
  });

  test("别人的会话查不到（SQL 带 userId）", async () => {
    const service = makeSessionService();
    service.dao.lockActive = jest.fn().mockResolvedValue(null);
    service.dao.findOwn = jest.fn().mockResolvedValue(null);

    await expect(
      service.prepareResume({
        sessionId: "s1",
        clarifyId: "cl1",
        userId: "u2",
        circleId: "c1",
        answers: {}
      })
    ).rejects.toThrow("不存在或已失效");
  });

  test("跳过时按空答案继续", async () => {
    const service = makeSessionService();
    service.dao.lockActive = jest.fn().mockResolvedValue(baseSession);

    const result = await service.prepareResume({
      sessionId: "s1",
      clarifyId: "cl1",
      userId: "u1",
      circleId: "c1",
      answers: { location: "海底捞" },
      skip: true
    });

    const tools = result.history.filter(item => item.role === "tool");
    expect(JSON.parse(tools[1].content).answers).toEqual({});
    expect(service.clarifyDao.markSkipped).toHaveBeenCalled();
  });
});

describe("追问字段归一化", () => {
  test("丢掉非法类型、非法键，并限制最多 4 个", () => {
    const fields = normalizeFields([
      { key: "a", label: "甲", type: "text" },
      { key: "b", label: "乙", type: "unknown" },
      { key: "", label: "丙", type: "text" },
      { key: "c", label: "丁", type: "select", options: [{ value: "x", label: "X" }] },
      { key: "d", label: "戊", type: "number" },
      { key: "e", label: "己", type: "text" },
      { key: "f", label: "庚", type: "text" }
    ]);
    expect(fields).toHaveLength(MAX_FIELDS);
    expect(fields.map(item => item.key)).toEqual(["a", "c", "d", "e"]);
    expect(fields[1].options[0]).toEqual({ value: "x", label: "X", hint: "" });
    expect(fields[0].required).toBe(true);
  });

  test("非数组返回空", () => {
    expect(normalizeFields(null)).toEqual([]);
  });
});

describe("答案校验", () => {
  const fields = [
    { key: "startTime", label: "开始时间", type: "datetime", required: true, options: [] },
    { key: "invitee_1", label: "邀请人", type: "member_select", required: true, options: [{ value: "u1", label: "张三", hint: "" }] },
    { key: "tags", label: "标签", type: "multi_select", required: false, options: [{ value: "t1", label: "火锅", hint: "" }] }
  ];

  test("必填缺失时抛出字段名", () => {
    expect(() => validateAnswers(fields, {})).toThrow("开始时间");
  });

  test("选项不在候选内时拒绝", () => {
    expect(() =>
      validateAnswers(fields, { startTime: "2026-11-21 19:00", invitee_1: "u999" })
    ).toThrow("选项无效");
  });

  test("多选过滤非法值", () => {
    const result = validateAnswers(
      fields,
      { startTime: "2026-11-21 19:00", invitee_1: "u1", tags: ["t1", "t2"] },
      false
    );
    expect(result.tags).toEqual(["t1"]);
  });

  test("跳过时返回空对象，不做必填校验", () => {
    expect(validateAnswers(fields, {}, true)).toEqual({});
  });
});
