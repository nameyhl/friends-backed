/**
 * ai.service.js
 * 功能：AI 对话服务（SSE 流式）
 * M5 改造：每个请求独立 AgentStream 实例（修复全局单例跨用户串话），
 *          并补 SSE 心跳、25s 整体超时、客户端断开中断、待确认卡片下发
 */

import AiTool from "../utils/aiTool.js";
import AgentStream from "../utils/agent.js";

const HEARTBEAT_MS = 15000;
const TOTAL_TIMEOUT_MS = 25000;

class AiService {
  constructor() {
    // AiTool 只持有无状态的 HTTP 客户端，可复用；AgentStream 必须按请求创建
    this.aiTool = new AiTool();
  }

  /**
   * 简单对话（非流式）
   * @param {string} userMessage 用户消息
   * @param {*} context { circleId, userId }
   * @returns {Promise<string>} AI 回复
   */
  async chatWithAI(userMessage, context = {}) {
    if (!userMessage) throw new Error("用户消息不能为空");
    const agent = new AgentStream({ aiTool: this.aiTool, context, sourceText: userMessage });
    const result = await agent.runStream(userMessage, null);
    return result.content;
  }

  /**
   * 流式对话（SSE）
   * @param {*} req 请求对象（需 jwt + circleId 中间件）
   * @param {*} res 响应对象
   * @param {string} userMessage 用户消息
   * @param {Array} history 历史消息
   */
  async chatWithAIStream(req, res, userMessage, history = []) {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    if (typeof res.flushHeaders === "function") res.flushHeaders();

    let closed = false;
    const write = payload => {
      if (closed || res.writableEnded) return;
      res.write(payload);
    };
    const writeData = data => write(`data: ${JSON.stringify(data)}\n\n`);
    const finish = () => {
      if (closed) return;
      write("data: [DONE]\n\n");
      closed = true;
      res.end();
    };

    // SSE 心跳：防止代理/浏览器在长任务期间断开
    const heartbeat = setInterval(() => write(": ping\n\n"), HEARTBEAT_MS);

    // 客户端断开 / 整体超时 → 中断 LLM 调用
    const controller = new AbortController();
    const totalTimer = setTimeout(() => controller.abort(new Error("timeout")), TOTAL_TIMEOUT_MS);
    const onClose = () => {
      if (!closed) {
        closed = true;
        controller.abort(new Error("client_closed"));
      }
    };
    res.on("close", onClose);

    try {
      const context = {
        circleId: req.circleId,
        userId: req.user?.id,
        circleRole: req.circleRole || req.userCircle?.role
      };
      const agent = new AgentStream({
        aiTool: this.aiTool,
        context,
        sourceText: userMessage,
        history,
        onAction: action => writeData({ type: "action", ...action })
      });

      const result = await agent.runStream(
        userMessage,
        chunk => writeData({ chunk }),
        { signal: controller.signal }
      );

      if (closed) return;
      writeData({ type: result.type, content: result.content, done: true });
      finish();
    } catch (error) {
      console.error("❌ 流式对话错误:", error);
      if (closed) return;
      writeData({
        type: "error",
        content: controller.signal.aborted ? "助手响应超时，请重试" : "助手暂时不可用，请稍后重试"
      });
      finish();
    } finally {
      clearInterval(heartbeat);
      clearTimeout(totalTimer);
      res.off("close", onClose);
    }
  }
}

export default AiService;
