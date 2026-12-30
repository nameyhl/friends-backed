import { jest } from "@jest/globals";
import AgentStream from "../utils/agent.js";
import { hydrateMemberFields } from "../utils/agent.js";

const askArgs = {
  question: "活动什么时候开始、在哪里？",
  fields: [
    { key: "startTime", label: "开始时间", type: "datetime", required: true },
    { key: "location", label: "地点", type: "text", required: true }
  ]
};

function buildToolCall(id, name, args) {
  return {
    id,
    type: "function",
    function: { name, arguments: JSON.stringify(args) }
  };
}

function buildAgent({ toolCalls, clarifyService, sessionService, aiTool }) {
  const agent = new AgentStream({
    aiTool,
    context: { circleId: "c1", userId: "u1" },
    sourceText: "帮我建个活动",
    clarifyService,
    sessionService
  });
  agent.toolMap.query_circle_context = jest.fn().mockResolvedValue({
    success: true,
    scope: "members",
    list: [{ userId: "u1", nickname: "张三" }]
  });
  if (toolCalls) {
    aiTool.chatWithToolsStream.mockResolvedValueOnce({
      content: null,
      toolCalls,
      message: { role: "assistant", content: null, tool_calls: toolCalls }
    });
  }
  return agent;
}

describe("Agent 挂起（ask_user）", () => {
  test("同一条消息里既有普通工具又有 ask_user：普通工具先执行，ask_user 挂起", async () => {
    const callSearch = buildToolCall("call_1", "query_circle_context", { scope: "members" });
    const callAsk = buildToolCall("call_2", "ask_user", askArgs);
    const aiTool = { chatWithToolsStream: jest.fn() };
    const clarifyService = {
      create: jest.fn().mockResolvedValue({
        clarifyId: "cl1",
        sessionId: "s1",
        question: askArgs.question,
        fields: askArgs.fields,
        expireAt: "2026-11-19 14:00:00"
      })
    };
    const sessionService = {
      createFromPause: jest.fn().mockResolvedValue({ sessionId: "s1" }),
      savePause: jest.fn(),
      close: jest.fn()
    };

    const agent = buildAgent({
      toolCalls: [callSearch, callAsk],
      clarifyService,
      sessionService,
      aiTool
    });

    const result = await agent.runStream("帮我建个活动", () => {});

    expect(result.type).toBe("awaiting_input");
    expect(agent.sessionId).toBe("s1");

    // 已执行的工具结果被暂存，未执行的 ask_user 原样保存
    const pausePayload = sessionService.createFromPause.mock.calls[0][0];
    expect(pausePayload.pendingCalls).toHaveLength(1);
    expect(pausePayload.pendingCalls[0].id).toBe("call_2");
    expect(Object.keys(pausePayload.doneResults)).toEqual(["call_1"]);
    expect(pausePayload.doneResults.call_1).toContain("\"success\":true");
    expect(pausePayload.iteration).toBe(1);

    // 会话未把 tool 结果塞进 history（恢复时按原顺序整组重放）
    expect(pausePayload.history.some(item => item.role === "tool")).toBe(false);

    expect(clarifyService.create).toHaveBeenCalledTimes(1);
    const clarifyArgs = clarifyService.create.mock.calls[0][0];
    expect(clarifyArgs.sessionId).toBe("s1");
    expect(clarifyArgs.question).toBe(askArgs.question);
    expect(clarifyArgs.fields).toHaveLength(2);
  });

  test("member_select 缺 options 时用最近的 resolve_member 候选兜底", async () => {
    const callAsk = buildToolCall("call_9", "ask_user", {
      question: "哪一位小张？",
      fields: [{ key: "invitee_1", label: "邀请人", type: "member_select", required: true }]
    });
    const aiTool = { chatWithToolsStream: jest.fn() };
    const clarifyService = {
      create: jest.fn().mockResolvedValue({ clarifyId: "cl2", sessionId: "s2", fields: [] })
    };
    const sessionService = {
      createFromPause: jest.fn().mockResolvedValue({ sessionId: "s2" }),
      savePause: jest.fn()
    };

    const agent = buildAgent({ toolCalls: [callAsk], clarifyService, sessionService, aiTool });
    agent.toolMap._state.memberQueries.push({
      name: "小张",
      candidateIds: ["u1", "u2"],
      candidates: [
        { userId: "u1", nickname: "张三", alias: "小张", hint: "一起参加过 3 次活动" },
        { userId: "u2", nickname: "张伟", alias: "小张", hint: "暂无共同活动" }
      ]
    });

    await agent.runStream("叫上小张", () => {});

    const clarifyArgs = clarifyService.create.mock.calls[0][0];
    expect(clarifyArgs.fields[0].options).toHaveLength(2);
    expect(clarifyArgs.fields[0].options[0]).toEqual({
      value: "u1",
      label: "张三（小张）",
      hint: "一起参加过 3 次活动"
    });
    expect(clarifyArgs.meta.memberQueries).toHaveLength(1);
  });

  test("没有 ask_user 时正常返回 answer，不创建会话", async () => {
    const callSearch = buildToolCall("call_1", "query_circle_context", { scope: "members" });
    const aiTool = { chatWithToolsStream: jest.fn() };
    aiTool.chatWithToolsStream
      .mockResolvedValueOnce({
        content: null,
        toolCalls: [callSearch],
        message: { role: "assistant", content: null, tool_calls: [callSearch] }
      })
      .mockResolvedValueOnce({
        content: "圈子里有 1 位成员。",
        toolCalls: null,
        message: { role: "assistant", content: "圈子里有 1 位成员。" }
      });

    const sessionService = { createFromPause: jest.fn(), savePause: jest.fn() };
    const clarifyService = { create: jest.fn() };
    const agent = buildAgent({ clarifyService, sessionService, aiTool });

    const result = await agent.runStream("圈里有谁", () => {});

    expect(result.type).toBe("answer");
    expect(result.content).toBe("圈子里有 1 位成员。");
    expect(sessionService.createFromPause).not.toHaveBeenCalled();
    expect(agent.history.some(item => item.role === "tool")).toBe(true);
  });
});

describe("Agent 恢复（resume）", () => {
  test("从已消耗轮次继续，且不重复追加 system/user", async () => {
    const aiTool = { chatWithToolsStream: jest.fn() };
    aiTool.chatWithToolsStream.mockResolvedValueOnce({
      content: "好了，已经整理成卡片。",
      toolCalls: null,
      message: { role: "assistant", content: "好了，已经整理成卡片。" }
    });

    const agent = new AgentStream({
      aiTool,
      context: { circleId: "c1", userId: "u1" },
      clarifyService: { create: jest.fn() },
      sessionService: { savePause: jest.fn(), close: jest.fn() }
    });

    const history = [
      { role: "system", content: "你是助手" },
      { role: "user", content: "帮我建个活动" },
      {
        role: "assistant",
        content: null,
        tool_calls: [{ id: "call_2", type: "function", function: { name: "ask_user", arguments: "{}" } }]
      },
      { role: "tool", tool_call_id: "call_2", content: "{\"answers\":{\"location\":\"海底捞\"}}" }
    ];

    const result = await agent.resume(history, 2, () => {});

    expect(result.type).toBe("answer");
    const messages = aiTool.chatWithToolsStream.mock.calls[0][0];
    expect(messages.filter(item => item.role === "system")).toHaveLength(1);
    expect(messages.filter(item => item.role === "user")).toHaveLength(1);
    // 恢复时喂给模型的第一批消息末尾必须是补上的 tool 结果（协议配对）
    expect(messages[2].role).toBe("assistant");
    expect(Array.isArray(messages[2].tool_calls)).toBe(true);
    expect(messages[3].role).toBe("tool");
    expect(messages[3].tool_call_id).toBe("call_2");
  });
});

describe("hydrateMemberFields", () => {
  test("已有 options 的字段保持原样", () => {
    const fields = [
      { key: "a", label: "甲", type: "member_select", options: [{ value: "u1", label: "张三" }] }
    ];
    expect(hydrateMemberFields(fields, [])).toEqual(fields);
  });

  test("非 member_select 字段不处理", () => {
    const fields = [{ key: "b", label: "时间", type: "datetime" }];
    expect(hydrateMemberFields(fields, [])).toEqual(fields);
  });
});
