/**
 * ai.service.js
 * 功能：AI 对话服务（SSE 流式）
 * M5 改造：每个请求独立 AgentStream 实例（修复全局单例跨用户串话），
 *          并补 SSE 心跳、25s 整体超时、客户端断开中断、待确认卡片下发
 * M6 改造：支持 ask_user 挂起（clarify 帧）与 /aiChat/resume 恢复
 *          设计见 DOC/智能助手-交互式追问与成员消歧开发文档.md
 */

import AiTool from "../utils/aiTool.js";
import AgentStream from "../utils/agent.js";
import AiChatSessionService from "./aiChatSession.service.js";
import MemberAliasService from "./memberAlias.service.js";
import { isBizError } from "../configs/errors.js";

const HEARTBEAT_MS = 15000;
/**
 * 整体超时：追问机制上线后一轮对话最多可跑 5 轮模型调用，25s 已经不够用
 * 默认 55s，刻意压在 nginx 默认 proxy_read_timeout(60s) 之内；
 * 若需要更长，同时调 AI_TOTAL_TIMEOUT_MS 与 nginx 的 proxy_read_timeout
 */
const TOTAL_TIMEOUT_MS = Number(process.env.AI_TOTAL_TIMEOUT_MS) || 55000;

class AiService {
  constructor() {
    // AiTool 只持有无状态的 HTTP 客户端，可复用；AgentStream 必须按请求创建
    this.aiTool = new AiTool();
    this.sessionService = new AiChatSessionService();
    this.memberAliasService = new MemberAliasService();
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
   * 建立 SSE 通道：响应头、心跳、整体超时、客户端断开中断
   * @param {*} res 响应对象
   */
  createStream(res) {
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
    const totalTimer = setTimeout(
      () => controller.abort(new Error("timeout")),
      TOTAL_TIMEOUT_MS
    );
    const onClose = () => {
      if (!closed) {
        closed = true;
        controller.abort(new Error("client_closed"));
      }
    };
    res.on("close", onClose);

    return {
      write,
      writeData,
      finish,
      controller,
      isClosed: () => closed,
      dispose: () => {
        clearInterval(heartbeat);
        clearTimeout(totalTimer);
        res.off("close", onClose);
      }
    };
  }

  /**
   * 统一结果下发：answer / error / awaiting_input
   * @param {*} stream createStream 的返回
   * @param {*} result Agent 循环结果
   */
  emitResult(stream, result) {
    if (stream.isClosed()) return;

    if (result.type === "awaiting_input" && result.clarify) {
      const { clarifyId, sessionId, question, fields, expireAt } = result.clarify;
      stream.writeData({
        type: "clarify",
        clarifyId,
        sessionId,
        question,
        fields,
        expireAt
      });
      stream.writeData({ type: "awaiting_input", clarifyId, done: true });
      stream.finish();
      return;
    }

    stream.writeData({ type: result.type, content: result.content, done: true });
    stream.finish();
  }

  /**
   * 流式对话（SSE）
   * @param {*} req 请求对象（需 jwt + circleId 中间件）
   * @param {*} res 响应对象
   * @param {string} userMessage 用户消息
   * @param {Array} history 历史消息
   */
  async chatWithAIStream(req, res, userMessage, history = []) {
    const stream = this.createStream(res);
    const context = {
      circleId: req.circleId,
      userId: req.user?.id,
      circleRole: req.circleRole || req.userCircle?.role
    };

    try {
      const agent = new AgentStream({
        aiTool: this.aiTool,
        context,
        sourceText: userMessage,
        history,
        onAction: action => stream.writeData({ type: "action", ...action })
      });

      const result = await agent.runStream(
        userMessage,
        chunk => stream.writeData({ chunk }),
        { signal: stream.controller.signal }
      );

      if (result.type === "answer" && agent.sessionId) {
        await this.sessionService.close(agent.sessionId);
      }
      this.emitResult(stream, result);
    } catch (error) {
      console.error("❌ 流式对话错误:", error);
      if (stream.isClosed()) return;
      stream.writeData({
        type: "error",
        content: stream.controller.signal.aborted
          ? "助手响应超时，请重试"
          : "助手暂时不可用，请稍后重试"
      });
      stream.finish();
    } finally {
      stream.dispose();
    }
  }

  /**
   * 用户回答追问后继续对话（SSE）
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @param {*} body { sessionId, clarifyId, answers, skip }
   */
  async chatWithAIResume(req, res, body = {}) {
    const stream = this.createStream(res);
    const userId = req.user?.id;
    const { sessionId, clarifyId, answers = {}, skip = false } = body;

    try {
      const prepared = await this.sessionService.prepareResume({
        sessionId,
        clarifyId,
        userId,
        circleId: req.circleId,
        answers,
        skip
      });

      // 成员白名单：候选集 + 用户实际选择的 userId，保证恢复后仍能通过邀请人校验
      const memberWhitelist = new Set();
      const memberQueries = prepared.clarify?.meta?.memberQueries || [];
      memberQueries.forEach(query => {
        (query.candidateIds || []).forEach(id => memberWhitelist.add(String(id)));
      });
      Object.values(prepared.answers || {}).forEach(value => {
        const list = Array.isArray(value) ? value : [value];
        list.filter(Boolean).forEach(id => memberWhitelist.add(String(id)));
      });

      const agent = new AgentStream({
        aiTool: this.aiTool,
        context: {
          circleId: req.circleId,
          userId,
          circleRole: req.circleRole
        },
        sessionId: prepared.sessionId,
        memberWhitelist,
        sourceText: prepared.clarify?.question || "",
        onAction: action => stream.writeData({ type: "action", ...action })
      });

      const result = await agent.resume(
        prepared.history,
        prepared.iteration,
        chunk => stream.writeData({ chunk }),
        { signal: stream.controller.signal }
      );

      if (result.type === "answer") {
        await this.sessionService.close(prepared.sessionId);
        await this.learnAliases({
          circleId: req.circleId,
          userId,
          answers: prepared.answers,
          memberQueries
        });
      }

      this.emitResult(stream, result);
    } catch (error) {
      console.error("❌ 恢复对话错误:", error);
      if (stream.isClosed()) return;
      const message = isBizError(error)
        ? error.message
        : stream.controller.signal.aborted
          ? "助手响应超时，请重试"
          : "助手暂时不可用，请稍后重试";
      stream.writeData({
        type: "error",
        content: message,
        code: isBizError(error) ? error.bizCode : null
      });
      stream.finish();
    } finally {
      stream.dispose();
    }
  }

  /**
   * 别名沉淀：用户选定后记住「小张 → 张三」，失败不影响主流程
   */
  async learnAliases({ circleId, userId, answers, memberQueries }) {
    if (!Array.isArray(memberQueries) || memberQueries.length === 0) return;
    try {
      await this.memberAliasService.learnFromAnswers({
        circleId,
        answers,
        memberQueries,
        createdBy: userId
      });
    } catch (error) {
      console.warn("⚠️ 别名沉淀失败:", error.message);
    }
  }
}

export default AiService;
