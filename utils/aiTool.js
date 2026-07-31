import OpenAI from "openai";

let client = null;

class AiTool {
  constructor() {
    this.aiClient = new OpenAI({
      apiKey: process.env.AI_API_KEY,
      baseURL: process.env.AI_BASE_URL
    });
  }

  /**
   * 调用AI服务
   * @param {*} userMessage 用户消息
   * @param {*} history 历史消息
   * @param {*} options 选项
   * @returns AI回复
   */
  async chatWithAI(userMessage, history = []) {
    try {
      const messages = [];
      if (Array.isArray(history) && history.length > 0) {
        messages.push(...history);
      }
      messages.push({ role: "user", content: userMessage });

      const response = await this.aiClient.chat.completions.create({
        messages: messages,
        model: process.env.AI_API_MODEL || "qwen-plus"
      });

      return response.choices[0].message.content;
    } catch (error) {
      console.error("AI调用失败:", error);
      throw new Error(`AI服务异常: ${error.message}`);
    }
  }

  async chatWithAIStream(userMessage, historyOrOnChunk, onChunkParam) {
    try {
      // 兼容两种调用方式：
      // 1. chatWithAIStream(userMessage, history, onChunk)
      // 2. chatWithAIStream(userMessage, onChunk)
      let history = [];
      let onChunk = null;

      if (typeof historyOrOnChunk === "function") {
        // 第二种调用方式：第二个参数是回调函数
        onChunk = historyOrOnChunk;
      } else {
        // 第一种调用方式：第二个参数是历史记录
        history = Array.isArray(historyOrOnChunk) ? historyOrOnChunk : [];
        onChunk = onChunkParam;
      }

      const messages = [];
      if (history.length > 0) {
        messages.push(...history);
      }
      messages.push({ role: "user", content: userMessage });

      const stream = await this.aiClient.chat.completions.create({
        messages: messages,
        model: process.env.AI_API_MODEL || "qwen-plus",
        stream: true // 开启流式
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          onChunk(content); // 回调逐字输出
        }
      }
    } catch (error) {
      console.error("流式AI调用失败:", error);
      throw error;
    }
  }
}
export default AiTool;
