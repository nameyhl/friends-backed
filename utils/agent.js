/**
 * agent.js
 * M5 圈子记录助手：每个请求独立实例，按需查询/提议，写操作必须用户确认
 */

import { TOOLS_DEFINITIONS, createToolImplementations } from "./agentTools.business.js";
import AiTool from "./aiTool.js";

const MAX_HISTORY_MESSAGES = 16; // 最近 8 轮
const MAX_HISTORY_CHARS = 6000;
const MAX_TOOL_RESULT_CHARS = 6000;
const CALL_TIMEOUT_MS = 8000;
const MAX_TOKENS = 800;

const buildSystemPrompt = () => {
  const today = new Date().toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" });
  return `你是「老友记」圈子的记录助手，帮助用户记录地点、收藏店铺、发起活动和投票。今天是 ${today}。

规则：
1. 只能通过工具查询与提议，严禁编造地点、坐标、店铺、成员或活动信息。
2. 新建地点/收藏店铺前必须先调用 search_poi 获取真实坐标；用户没给坐标就追问，绝不能猜坐标。
3. 信息不足（缺少名称、时间、地点等）时，用一句话追问缺失字段，不要反复提问。
4. 所有写操作只能调用 propose_* 工具生成待确认卡片，并明确告诉用户“点击确认后才会保存”。
5. 用户确认前，绝不声称“已添加/已保存/已发起”。
6. 回答简短，不重复。`;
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

class AgentStream {
  /**
   * @param {*} config { context:{circleId,userId,circleRole}, sourceText, onAction, history }
   */
  constructor(config = {}) {
    this.aiTool = config.aiTool || new AiTool();
    this.model = config.model || process.env.AI_API_MODEL || "qwen3.7-plus";
    this.maxIterations = config.maxIterations || 3;
    this.temperature = config.temperature ?? 0.3;
    this.systemPrompt = config.systemPrompt || buildSystemPrompt();
    this.context = config.context || {};
    this.sourceText = config.sourceText || "";
    this.onAction = config.onAction;
    this.history = trimHistory(config.history);
    this.toolDefinitions = TOOLS_DEFINITIONS;
    this.poiWhitelist = new Set();
    this.toolMap = createToolImplementations({
      ...this.context,
      sourceText: this.sourceText,
      poiWhitelist: this.poiWhitelist,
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
   * 流式运行 Agent
   * @param {string} userInput 用户输入
   * @param {Function} onChunk 文本回调
   * @param {*} options { signal }
   * @returns {Promise<{type:string, content:string}>}
   */
  async runStream(userInput, onChunk, options = {}) {
    if (typeof onChunk !== "function") onChunk = () => {};

    this.history = [
      { role: "system", content: this.systemPrompt },
      ...this.history,
      { role: "user", content: String(userInput || "").slice(0, 2000) }
    ];

    for (let iteration = 1; iteration <= this.maxIterations; iteration += 1) {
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
        const toolResults = await this.executeTools(result.toolCalls);
        this.history.push(...toolResults);
        continue;
      }

      return { type: "answer", content: result.content || "" };
    }

    return { type: "error", content: "助手响应超时，请重试" };
  }

  /**
   * 执行工具调用，并把结果回灌给模型
   * @param {Array} toolCalls 工具调用列表
   */
  async executeTools(toolCalls) {
    const results = [];
    for (const toolCall of toolCalls) {
      const funcName = toolCall?.function?.name || "";
      try {
        const funcArgs = JSON.parse(toolCall.function.arguments || "{}");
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
    return results;
  }
}

export default AgentStream;
