import LoggerConfig from "../configs/logger.config.js";
import Response from "../configs/response.js";
import AiService from "../services/ai.service.js";

const logger = new LoggerConfig();
/**
 * 用于处理AI聊天相关的路由请求
 * @class
 * @function AiController
 * @description 用于处理AI聊天相关的路由请求
 * @param {*} aiService AI服务对象
 */
class AiController {
  constructor() {
    this.aiService = new AiService();
  }
  /**
   * @function chat
   * @description 用于处理AI聊天相关的路由请求
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   */
  async chat(req, res) {
    try {
      const { userMessage } = req.body;
      const response = await this.aiService.chatWithAI(userMessage);
      new Response(res).success(response);
    } catch (error) {
      logger.error(`AI聊天失败: ${error.message}`);
      new Response(res).error(error.message);
    }
  }

  async stream(req, res) {
    const { userMessage, history } = req.body;
    await this.aiService.chatWithAIStream(res, userMessage, history);
  }
}
export default AiController;
