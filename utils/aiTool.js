import OpenAI from "openai";

let client = null;

class AiTool {
  constructor() {
    this.aiClient = new OpenAI({
      apiKey: process.env.AI_API_KEY || "sk-97251e3432304bc5b32c986cdc5a7108",
      baseURL:
        process.env.AI_BASE_URL ||
        "https://ws-ialg88v3qil8ef4g.cn-beijing.maas.aliyuncs.com/compatible-mode/v1"
    });
  }

  /**
   * 调用AI服务
   * @param {*} userMessage 用户消息
   * @param {*} history 历史消息
   * @param {*} enableSearch 是否启用联网搜索，默认为 true
   * @returns AI回复
   */
  async chatWithAI(userMessage, history = [], enableSearch = true) {
    try {
      const messages = [];
      if (Array.isArray(history) && history.length > 0) {
        messages.push(...history);
      }
      messages.push({ role: "user", content: userMessage });

      const requestBody = {
        messages: messages,
        model: process.env.AI_API_MODEL || "qwen3.7-plus"
      };

      // 启用联网搜索
      if (enableSearch) {
        requestBody.enable_search = true;
      }

      const response = await this.aiClient.chat.completions.create(requestBody);

      return response.choices[0].message.content;
    } catch (error) {
      console.error("AI调用失败:", error);
      throw new Error(`AI服务异常: ${error.message}`);
    }
  }

  /**
   * 调用AI服务，支持流式输出
   * @param {*} userMessage 用户消息
   * @param {*} history 历史消息
   * @param {*} onChunk 回调函数，用于逐字输出
   * @param {*} enableSearch 是否启用联网搜索，默认为 true
   * @returns AI回复
   */
  async chatWithAIStream(
    userMessage,
    historyOrOnChunk,
    onChunkParam,
    enableSearchParam
  ) {
    try {
      // 兼容多种调用方式：
      // 1. chatWithAIStream(userMessage, history, onChunk, enableSearch)
      // 2. chatWithAIStream(userMessage, onChunk, enableSearch)
      // 3. chatWithAIStream(userMessage, history, onChunk) - 默认启用联网搜索
      // 4. chatWithAIStream(userMessage, onChunk) - 默认启用联网搜索
      let history = [];
      let onChunk = null;
      let enableSearch = true;

      if (typeof historyOrOnChunk === "function") {
        // 第二种调用方式：第二个参数是回调函数
        onChunk = historyOrOnChunk;
        enableSearch = onChunkParam !== false; // 第三个参数作为 enableSearch
      } else {
        // 第一种调用方式：第二个参数是历史记录
        history = Array.isArray(historyOrOnChunk) ? historyOrOnChunk : [];
        onChunk = onChunkParam;
        enableSearch = enableSearchParam !== false; // 第四个参数作为 enableSearch
      }

      const messages = [];
      if (history.length > 0) {
        messages.push(...history);
      }
      messages.push({ role: "user", content: userMessage });

      const requestBody = {
        messages: messages,
        model: process.env.AI_API_MODEL || "qwen3.7-plus",
        stream: true // 开启流式
      };

      // 启用联网搜索
      if (enableSearch) {
        requestBody.enable_search = true;
      }

      const stream = await this.aiClient.chat.completions.create(requestBody);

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
  /**
   * 支持工具调用的对话（修复版）
   * @param {Array} messages - 完整的消息历史
   * @param {Array} tools - 工具定义列表
   * @param {boolean} enableSearch - 是否启用联网搜索
   * @returns {Object} { content, toolCalls, message }
   */
  async chatWithTools(messages, tools = [], enableSearch = true) {
    try {
      // 验证消息格式
      if (!Array.isArray(messages) || messages.length === 0) {
        throw new Error("消息历史不能为空");
      }

      const requestBody = {
        messages: messages, // 直接使用传入的历史
        model: process.env.AI_API_MODEL || "qwen3.7-plus",
        tools: tools,
        tool_choice: "auto"
      };

      if (enableSearch) {
        requestBody.enable_search = true;
      }

      const response = await this.aiClient.chat.completions.create(requestBody);
      const assistantMessage = response.choices[0].message;

      return {
        content: assistantMessage.content || null,
        toolCalls: assistantMessage.tool_calls || null,
        message: assistantMessage
      };
    } catch (error) {
      console.error("AI工具调用失败:", error);
      throw new Error(`AI服务异常: ${error.message}`);
    }
  }
}
export default AiTool;
