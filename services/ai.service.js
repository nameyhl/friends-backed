import aiTool from "../utils/aiTool.js";

import AgentStream from "../utils/agent.js";

/**
 * 用于处理AI聊天相关的服务
 * @class
 * @function AiService
 * @description 用于处理AI聊天相关的服务
 */
class AiService {
  constructor() {
    this.aiTool = new AgentStream({
      aiTool: new aiTool(),
      maxIterations: 5,
      temperature: 0.3
    });
  }
  /**
   * @function chatWithAI
   * @description 用于调用AI服务
   * @param {*} userMessage 用户消息
   * @returns AI回复
   */
  async chatWithAI(userMessage) {
    if (!userMessage) {
      throw new Error("用户消息不能为空");
    }
    try {
      const response = await this.aiTool.chatWithAI(userMessage);
      return response;
    } catch (error) {
      throw new Error(`AI服务异常: ${error.message}`);
    }
  }

  async chatWithAIStream(req, res) {
    const { userMessage } = req.body;

    // 设置 SSE 响应头
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    try {
      await this.aiTool.runStream(userMessage, chunk => {
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
      });
      res.write("data: [DONE]\n\n");
      res.end();
    } catch (error) {
      res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
      res.end();
    }
  }
}
export default AiService;
