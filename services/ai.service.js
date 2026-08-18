/**
 * agentService.js
 * 功能：对外提供服务接口
 * 职责：接收HTTP请求，调用Agent，返回结果
 */

import AiTool from "../utils/aiTool.js";
import AgentStream from "../utils/agent.js";

/**
 * AiService 类 - 对外服务接口
 */
class AiService {
  constructor() {
    // 初始化Agent
    this.agent = new AgentStream({
      aiTool: new AiTool(),
      maxIterations: 5, // 最多迭代5次
      temperature: 0.3 // 适中的创造性
    });
  }

  /**
   * 简单对话（非流式）
   * @param {string} userMessage - 用户消息
   * @returns {Promise<string>} AI回复
   */
  async chatWithAI(userMessage) {
    if (!userMessage) {
      throw new Error("用户消息不能为空");
    }

    try {
      // 使用Agent处理
      const result = await this.agent.runStream(userMessage, null);
      return result.content;
    } catch (error) {
      throw new Error(`AI服务异常: ${error.message}`);
    }
  }

  /**
   * 流式对话（SSE）
   * @param {Object} res - Express响应对象
   * @param {string} userMessage - 用户消息
   * @param {Array} history - 历史消息列表
   */
  async chatWithAIStream(res, userMessage, history = []) {
    // 设置 SSE 响应头
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    try {
      // 设置 Agent 的历史消息
      if (Array.isArray(history) && history.length > 0) {
        this.agent.setHistory(history);
      } else {
        // 新对话，重置Agent
        this.agent.reset();
      }

      // 运行Agent，流式输出
      const result = await this.agent.runStream(userMessage, chunk => {
        // 将每个chunk发送给客户端
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
      });

      // 发送完成信号
      res.write(
        `data: ${JSON.stringify({
          type: result.type,
          content: result.content,
          done: true
        })}\n\n`
      );

      res.write("data: [DONE]\n\n");
      res.end();
    } catch (error) {
      console.error("❌ 流式对话错误:", error);
      res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
      res.end();
    }
  }

  /**
   * 🆕 多轮对话支持
   * 保存对话上下文，支持连续对话
   */
  async chatWithContext(req, res) {
    const { userMessage, sessionId } = req.body;

    // 可以根据sessionId管理不同的对话历史
    // 这里简化处理，使用全局历史

    try {
      const result = await this.agent.runStream(userMessage, chunk => {
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
      });

      res.write(
        `data: ${JSON.stringify({
          type: result.type,
          content: result.content,
          done: true
        })}\n\n`
      );

      res.write("data: [DONE]\n\n");
      res.end();
    } catch (error) {
      console.error("❌ 上下文对话错误:", error);
      res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
      res.end();
    }
  }
}

export default AiService;
