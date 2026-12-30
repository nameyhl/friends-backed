/**
 * agent.js
 * M5 圈子记录助手：每个请求独立实例，按需查询/提议，写操作必须用户确认
 * M6 增强：支持 ask_user 挂起（等待用户回答）与 resume 恢复
 *          设计见 DOC/智能助手-交互式追问与成员消歧开发文档.md
 */

import { TOOLS_DEFINITIONS, createToolImplementations } from "./agentTools.business.js";
import AiTool from "./aiTool.js";
import AiClarifyService from "../services/aiClarify.service.js";
import AiChatSessionService from "../services/aiChatSession.service.js";

const MAX_HISTORY_MESSAGES = 16; // 最近 8 轮
const MAX_HISTORY_CHARS = 6000;
const MAX_TOOL_RESULT_CHARS = 6000;
/**
 * 单次模型调用超时
 * 说明：工具从 7 个增加到 9 个后，首轮带 tools 的调用实测约 6s，
 *      原先 8s 过于贴近上限，容易在输入较长时被误判超时（APIUserAbortError）
 */
const CALL_TIMEOUT_MS = Number(process.env.AI_CALL_TIMEOUT_MS) || 25000;
const MAX_TOKENS = 800;
/** 每次请求的模型轮次预算（追问会中断请求，故按请求计而非按会话计） */
const DEFAULT_MAX_ITERATIONS = 6;

const buildSystemPrompt = () => {
  const today = new Date().toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" });
  return `你是「老友记」圈子的记录助手，帮助用户记录地点、收藏店铺、发起活动和投票。今天是 ${today}。

规则：
1. 只能通过工具查询与提议，严禁编造地点、坐标、店铺、成员或活动信息。
2. 新建地点/收藏店铺前必须先调用 search_poi 获取真实坐标；用户没给坐标就追问，绝不能猜坐标。
3. 信息不足时不要用纯文本追问，一律调用 ask_user 提问；一次把缺的字段问全（最多 4 个），不要挤牙膏。
4. 所有写操作只能调用 propose_* 工具生成待确认卡片，并明确告诉用户“点击确认后才会保存”。
5. 用户确认前，绝不声称“已添加/已保存/已发起”。
6. 回答简短，不重复。
7. 邀请成员必须先调用 resolve_member 把称呼解析成 userId：
   - matched 有唯一结果 → 直接使用；
   - ambiguous=true → 必须调 ask_user（type=member_select）让用户选，严禁猜测；
   - 无命中 → 告知用户圈子里没有这个人。
8. ask_user 之后不要继续编造答案，等用户回答后再继续。
9. 用户回答后如果信息已齐全，直接生成提案，不要重复提问。`;
};

/**
 * 按条数与字符预算裁剪历史（不含 system）
 * @param {Array} history 历史消息
 */
const trimHistory = (history = []) => {
  const messages = history
    .filter(item => item && (item.role === "user" || item.role === "assistant"))
    .filter(item => typeof item.content === "string" && item.content.trim() !== "")
    .slice(-MAX_HISTORY_MESSAGES);

  let total = 0;
  const result = [];
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const item = messages[index];
    const size = item.content.length;
    if (total + size > MAX_HISTORY_CHARS && result.length > 0) break;
    result.unshift({ role: item.role, content: item.content });
    total += size;
  }
  return result;
};

const safeParse = text => {
  try {
    return JSON.parse(text || "{}") || {};
  } catch (error) {
    return {};
  }
};

/**
 * member_select 字段缺 options 时，用最近一次 resolve_member 的候选兜底填充
 * @param {Array} fields 模型给出的字段
 * @param {Array} memberQueries 本次会话的称呼解析记录
 */
export function hydrateMemberFields(fields = [], memberQueries = []) {
  const list = Array.isArray(fields) ? fields : [];
  const latest =
    Array.isArray(memberQueries) && memberQueries.length
      ? memberQueries[memberQueries.length - 1]
      : null;

  return list.map(field => {
    if (!field || field.type !== "member_select") return field;
    if (Array.isArray(field.options) && field.options.length > 0) return field;
    const candidates = latest?.candidates || [];
    return {
      ...field,
      options: candidates.map(item => ({
        value: item.userId,
        label: item.alias ? `${item.nickname}（${item.alias}）` : item.nickname,
        hint: item.hint || ""
      }))
    };
  });
}

class AgentStream {
  /**
   * @param {*} config { context:{circleId,userId,circleRole}, sourceText, onAction, history,
   *                      sessionId, memberWhitelist, clarifyService, sessionService }
   */
  constructor(config = {}) {
    this.aiTool = config.aiTool || new AiTool();
    this.model = config.model || process.env.AI_API_MODEL || "qwen3.7-plus";
    this.maxIterations = config.maxIterations || DEFAULT_MAX_ITERATIONS;
    this.temperature = config.temperature ?? 0.3;
    this.systemPrompt = config.systemPrompt || buildSystemPrompt();
    this.context = config.context || {};
    this.sourceText = config.sourceText || "";
    this.onAction = config.onAction;
    this.history = trimHistory(config.history);
    this.toolDefinitions = TOOLS_DEFINITIONS;
    this.poiWhitelist = config.poiWhitelist || new Set();
    this.memberWhitelist = config.memberWhitelist || new Set();
    this.sessionId = config.sessionId || null;
    this.clarifyService = config.clarifyService || new AiClarifyService();
    this.sessionService = config.sessionService || new AiChatSessionService();
    this.toolMap = createToolImplementations({
      ...this.context,
      sourceText: this.sourceText,
      poiWhitelist: this.poiWhitelist,
      memberWhitelist: this.memberWhitelist,
      onAction: this.onAction
    });
  }

  /**
   * 单次 LLM 调用超时控制（同时响应外部中断）
   */
  createCallSignal(outerSignal) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("timeout")), CALL_TIMEOUT_MS);
    const onAbort = () => controller.abort(new Error("aborted"));
    if (outerSignal) {
      if (outerSignal.aborted) controller.abort(new Error("aborted"));
      else outerSignal.addEventListener("abort", onAbort, { once: true });
    }
    return {
      signal: controller.signal,
      cleanup: () => {
        clearTimeout(timer);
        if (outerSignal) outerSignal.removeEventListener("abort", onAbort);
      }
    };
  }

  /**
   * 流式运行 Agent（首次请求）
   * @param {string} userInput 用户输入
   * @param {Function} onChunk 文本回调
   * @param {*} options { signal }
   */
  async runStream(userInput, onChunk, options = {}) {
    if (typeof onChunk !== "function") onChunk = () => {};

    this.history = [
      { role: "system", content: this.systemPrompt },
      ...this.history,
      { role: "user", content: String(userInput || "").slice(0, 2000) }
    ];

    return await this.runLoop(onChunk, options, 0);
  }

  /**
   * 从挂起现场恢复（用户已回答追问）
   * @param {Array} history 已补齐 tool 消息的完整 messages
   * @param {number} startIteration 已消耗的轮次
   * @param {Function} onChunk 文本回调
   * @param {*} options { signal }
   */
  async resume(history, startIteration, onChunk, options = {}) {
    if (typeof onChunk !== "function") onChunk = () => {};
    this.history = Array.isArray(history) ? [...history] : [];
    return await this.runLoop(onChunk, options, Number(startIteration) || 0);
  }

  /**
   * 工具循环主体
   * 预算按「每次请求」计算，跨轮次只累计不计扣 —— 否则用户连续追问几次后，
   * 最后一轮只剩 2-3 步可用，会在正常流程中被误判为超时。
   * @param {Function} onChunk 文本回调
   * @param {*} options { signal }
   * @param {number} startIteration 已消耗的累计轮次（仅用于落库观测）
   */
  async runLoop(onChunk, options = {}, startIteration = 0) {
    let budget = this.maxIterations;
    let iteration = Number(startIteration) || 0;

    while (budget > 0) {
      budget -= 1;
      iteration += 1;

      let result;
      const { signal, cleanup } = this.createCallSignal(options.signal);
      try {
        result = await this.aiTool.chatWithToolsStream(
          this.history,
          this.toolDefinitions,
          chunk => onChunk(chunk),
          { signal, maxTokens: MAX_TOKENS }
        );
      } catch (error) {
        if (signal.aborted) {
          return { type: "error", content: "助手响应超时，请重试" };
        }
        return { type: "error", content: `助手服务异常：${error.message}` };
      } finally {
        cleanup();
      }

      if (result.message) this.history.push(result.message);

      if (result.toolCalls && result.toolCalls.length > 0) {
        const outcome = await this.executeTools(result.toolCalls);

        if (outcome.paused) {
          const clarify = await this.pause(outcome, iteration);
          return {
            type: "awaiting_input",
            iteration,
            clarify,
            pendingCalls: outcome.pendingCalls,
            doneResults: outcome.doneResults
          };
        }

        this.history.push(...outcome.results);
        continue;
      }

      return { type: "answer", content: result.content || "", iteration };
    }

    return { type: "error", content: "这次需要处理的步骤有点多，请重试或补充更多信息" };
  }

  /**
   * 挂起：落库会话现场 + 创建追问记录
   * @param {*} outcome executeTools 的返回
   * @param {number} iteration 当前轮次
   */
  async pause(outcome, iteration) {
    if (this.sessionId) {
      await this.sessionService.savePause(this.sessionId, {
        history: this.history,
        pendingCalls: outcome.pendingCalls,
        doneResults: outcome.doneResults,
        iteration
      });
    } else {
      const session = await this.sessionService.createFromPause({
        circleId: this.context.circleId,
        userId: this.context.userId,
        history: this.history,
        pendingCalls: outcome.pendingCalls,
        doneResults: outcome.doneResults,
        iteration
      });
      this.sessionId = session.sessionId;
    }

    const memberQueries = this.toolMap._state?.memberQueries || [];
    const fields = hydrateMemberFields(outcome.askArgs?.fields, memberQueries);

    return await this.clarifyService.create({
      sessionId: this.sessionId,
      circleId: this.context.circleId,
      userId: this.context.userId,
      question: outcome.askArgs?.question || "请补充以下信息",
      fields,
      meta: {
        toolCallId: outcome.pendingCalls?.[0]?.id || null,
        memberQueries
      }
    });
  }

  /**
   * 执行工具调用，遇到 ask_user 时暂停其余工具的推进
   * @param {Array} toolCalls 工具调用列表
   */
  async executeTools(toolCalls) {
    const results = [];
    const pendingCalls = [];
    let askArgs = null;

    for (const toolCall of toolCalls) {
      const funcName = toolCall?.function?.name || "";

      if (funcName === "ask_user") {
        if (!askArgs) askArgs = safeParse(toolCall.function?.arguments);
        pendingCalls.push({
          id: toolCall.id,
          type: toolCall.type || "function",
          function: {
            name: funcName,
            arguments: toolCall.function?.arguments || "{}"
          }
        });
        continue;
      }

      try {
        const funcArgs = safeParse(toolCall.function?.arguments);
        if (!this.toolMap[funcName]) {
          results.push({
            tool_call_id: toolCall.id,
            role: "tool",
            content: JSON.stringify({ success: false, message: `未知工具：${funcName}` })
          });
          continue;
        }
        const output = await this.toolMap[funcName](funcArgs);
        const content = JSON.stringify(output);
        results.push({
          tool_call_id: toolCall.id,
          role: "tool",
          content:
            content.length > MAX_TOOL_RESULT_CHARS
              ? `${content.slice(0, MAX_TOOL_RESULT_CHARS)}...(结果过长已裁剪)`
              : content
        });
      } catch (error) {
        results.push({
          tool_call_id: toolCall.id,
          role: "tool",
          content: JSON.stringify({
            success: false,
            message: `工具执行失败：${error.message}`
          })
        });
      }
    }

    if (pendingCalls.length === 0) {
      return { paused: false, results };
    }

    const doneResults = results.reduce((acc, item) => {
      acc[item.tool_call_id] = item.content;
      return acc;
    }, {});

    return { paused: true, results, pendingCalls, doneResults, askArgs };
  }
}

export default AgentStream;
