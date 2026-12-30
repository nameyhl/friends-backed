import LoggerConfig from "../configs/logger.config.js";
import Response from "../configs/response.js";
import { BIZ } from "../configs/bizCode.js";
import AiService from "../services/ai.service.js";
import AiActionService from "../services/aiAction.service.js";

const logger = new LoggerConfig();
/**
 * 用于处理AI聊天相关的路由请求
 * @class
 * @function AiController
 * @description 用于处理AI聊天相关的路由请求
 */
class AiController {
  constructor() {
    this.aiService = new AiService();
    this.aiActionService = new AiActionService();
  }
  /**
   * @function chat
   * @description 非流式对话
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async chat(req, res) {
    try {
      const { userMessage } = req.body;
      const response = await this.aiService.chatWithAI(userMessage, {
        circleId: req.circleId,
        userId: req.user?.id
      });
      new Response(res).success(response);
    } catch (error) {
      logger.error(`AI聊天失败: ${error.message}`);
      new Response(res).error(error.message);
    }
  }

  /**
   * @function stream
   * @description SSE 流式对话（M5：支持 action 帧下发待确认卡片；M6：支持 clarify 帧挂起）
   */
  async stream(req, res) {
    const { userMessage, history } = req.body;
    await this.aiService.chatWithAIStream(req, res, userMessage, history);
  }

  /**
   * @function resume
   * @description 用户回答追问后继续对话（SSE）
   */
  async resume(req, res) {
    const { sessionId, clarifyId, answers } = req.body || {};
    if (!sessionId || !clarifyId) {
      return new Response(res).fail(BIZ.VALIDATION, "缺少 sessionId 或 clarifyId");
    }
    await this.aiService.chatWithAIResume(req, res, {
      sessionId,
      clarifyId,
      answers: answers || {},
      skip: false
    });
  }

  /**
   * @function skipClarify
   * @description 跳过本次追问（按空答案继续）
   */
  async skipClarify(req, res) {
    const { sessionId } = req.body || {};
    await this.aiService.chatWithAIResume(req, res, {
      sessionId,
      clarifyId: req.params.id,
      answers: {},
      skip: true
    });
  }

  /**
   * @function cancelAction
   * @description 用户主动取消助手待确认操作
   */
  async cancelAction(req, res) {
    try {
      const result = await this.aiActionService.cancel({
        id: req.params.id,
        userId: req.user.id,
        circleId: req.circleId
      });
      return new Response(res).success(result);
    } catch (error) {
      if (error.bizCode) return new Response(res).fail(error.bizCode, error.message, error.data);
      logger.error(error);
      return new Response(res).error(error.message);
    }
  }
}
export default AiController;
