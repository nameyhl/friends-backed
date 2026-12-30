import { v4 as uuidv4 } from "uuid";
import AiChatSessionDao from "../dao/aiChatSession.dao.js";
import AiClarifyDao from "../dao/aiClarify.dao.js";
import { validateAnswers } from "./aiClarify.service.js";
import BizError, { BIZ } from "../configs/errors.js";
import { formatTime } from "../utils/index.js";

/** 会话有效期：30 分钟（与追问一致） */
export const SESSION_TTL_MS = 30 * 60 * 1000;

const isExpired = expireAt => {
  if (!expireAt) return false;
  const time = new Date(expireAt).getTime();
  return Number.isFinite(time) ? time < Date.now() : false;
};

/**
 * 助手会话服务（M6）：保存/恢复「挂起现场」，让追问与回答在同一个会话里连续进行
 */
class AiChatSessionService {
  constructor() {
    this.dao = new AiChatSessionDao();
    this.clarifyDao = new AiClarifyDao();
  }

  /**
   * 首次挂起时创建会话
   * @param {*} params { circleId, userId, history, pendingCalls, doneResults, iteration }
   */
  async createFromPause({ circleId, userId, history, pendingCalls, doneResults, iteration }) {
    const id = uuidv4();
    const expireAt = formatTime(new Date(Date.now() + SESSION_TTL_MS));
    await this.dao.createSession({
      id,
      circleId,
      userId,
      history,
      pendingCalls,
      doneResults,
      iteration: Number(iteration) || 0,
      status: "active",
      expireAt
    });
    return { sessionId: id, expireAt };
  }

  /**
   * 同一会话再次挂起（连续追问）
   */
  async savePause(sessionId, payload) {
    return await this.dao.savePause(sessionId, payload);
  }

  /**
   * 准备恢复：加锁校验 → 标记问题已答（幂等）→ 按原顺序补齐 tool 消息 → 回写会话
   *
   * 关键点：OpenAI 协议要求一条 assistant 消息里的每个 tool_call 都必须有配对的 tool 消息，
   * 因此这里按 pendingCalls 的原始顺序整组重放（已执行的取 doneResults，未执行的取用户答案）。
   *
   * @param {*} params { sessionId, clarifyId, userId, circleId, answers, skip }
   * @returns {{sessionId, history, iteration, clarify, answers}}
   */
  async prepareResume({ sessionId, clarifyId, userId, circleId, answers = {}, skip = false }) {
    return await this.dao.transaction(async connection => {
      const session = await this.dao.lockActive(sessionId, userId, circleId, connection);

      if (!session) {
        const exists = await this.dao.findOwn(sessionId, userId, circleId);
        if (!exists) {
          throw new BizError(BIZ.NOT_FOUND, "会话不存在或已失效");
        }
        if (exists.status === "expired" || isExpired(exists.expireAt)) {
          throw new BizError(BIZ.VALIDATION, "会话已过期，请重新发起");
        }
        throw new BizError(BIZ.DUPLICATE, "会话已结束，请重新发起");
      }

      if (isExpired(session.expireAt)) {
        throw new BizError(BIZ.VALIDATION, "会话已过期，请重新发起");
      }

      const clarify = await this.clarifyDao.findById(clarifyId);
      if (!clarify || clarify.sessionId !== sessionId || clarify.userId !== userId) {
        throw new BizError(BIZ.NOT_FOUND, "问题不存在或已失效");
      }
      if (clarify.status === "pending" && isExpired(clarify.expireAt)) {
        await this.clarifyDao.expireOne(clarifyId);
        throw new BizError(BIZ.VALIDATION, "问题已过期，请重新发起");
      }

      const pendingCalls = Array.isArray(session.pendingCalls) ? session.pendingCalls : [];
      if (pendingCalls.length === 0) {
        throw new BizError(BIZ.DUPLICATE, "该会话没有待回答的问题");
      }

      // 服务端校验答案：必填项不能空、选项必须来自服务端下发的 candidates
      // （前端校验不可信；member_select 的 userId 也靠这一步挡住伪造）
      const safeAnswers = validateAnswers(clarify.fields || [], answers, skip);

      const affected = skip
        ? await this.clarifyDao.markSkipped(clarifyId, sessionId, connection)
        : await this.clarifyDao.markAnswered(clarifyId, sessionId, safeAnswers, connection);
      if (!affected) {
        throw new BizError(BIZ.DUPLICATE, "该问题已提交过，请勿重复提交");
      }

      const answerPayload = skip ? {} : safeAnswers;
      const doneResults = session.doneResults || {};
      const toolMessages = pendingCalls.map(call => {
        const funcName = call?.function?.name || "";
        if (funcName === "ask_user") {
          return {
            role: "tool",
            tool_call_id: call.id,
            content: JSON.stringify({ success: true, answers: answerPayload })
          };
        }
        const cached = doneResults[call.id];
        return {
          role: "tool",
          tool_call_id: call.id,
          content:
            typeof cached === "string"
              ? cached
              : JSON.stringify(cached ?? { success: false, message: "工具未执行" })
        };
      });

      const history = [...(session.history || []), ...toolMessages];
      await this.dao.saveResume(
        sessionId,
        { history, iteration: Number(session.iteration) || 0 },
        connection
      );

      return {
        sessionId,
        history,
        iteration: Number(session.iteration) || 0,
        clarify,
        answers: answerPayload
      };
    });
  }

  /**
   * 关闭会话（对话自然结束）
   */
  async close(sessionId) {
    return await this.dao.closeSession(sessionId, "closed");
  }

  /**
   * 清理超时会话（定时任务调用）
   */
  async expireOutdated() {
    return await this.dao.expireOutdated();
  }
}

export default AiChatSessionService;
