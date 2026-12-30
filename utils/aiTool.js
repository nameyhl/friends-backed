/**
 * aiTool.js
 * 功能：封装AI服务调用
 * 职责：提供统一的AI调用接口，支持流式、工具调用等
 */

import OpenAI from "openai";

class AiTool {
  constructor() {
    // 初始化OpenAI客户端
    const apiKey = process.env.AI_API_KEY
    if (!apiKey) {
      throw new Error("AI_API_KEY 未配置")
    }

    this.aiClient = new OpenAI({
      apiKey,
      baseURL:
        process.env.AI_BASE_URL ||
        "https://ws-ialg88v3qil8ef4g.cn-beijing.maas.aliyuncs.com/compatible-mode/v1"
    });
  }

  /**
   * 简单对话（非流式）
   * @param {string} userMessage - 用户消息
   * @param {Array} history - 历史消息
   * @param {boolean} enableSearch - 是否启用联网搜索
   * @returns {Promise<string>} AI回复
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
   * 流式对话
   * @param {string} userMessage - 用户消息
   * @param {Function|Array} historyOrOnChunk - 历史记录或回调函数
   * @param {Function} onChunkParam - 回调函数
   * @param {boolean} enableSearchParam - 是否启用联网搜索
   * @returns {Promise<void>}
   */
  async chatWithAIStream(
    userMessage,
    historyOrOnChunk,
    onChunkParam,
    enableSearchParam
  ) {
    try {
      // 兼容多种调用方式
      let history = [];
      let onChunk = null;
      let enableSearch = true;

      if (typeof historyOrOnChunk === "function") {
        onChunk = historyOrOnChunk;
        enableSearch = onChunkParam !== false;
      } else {
        history = Array.isArray(historyOrOnChunk) ? historyOrOnChunk : [];
        onChunk = onChunkParam;
        enableSearch = enableSearchParam !== false;
      }

      const messages = [];
      if (history.length > 0) {
        messages.push(...history);
      }
      messages.push({ role: "user", content: userMessage });

      const requestBody = {
        messages: messages,
        model: process.env.AI_API_MODEL || "qwen3.7-plus",
        stream: true
      };

      if (enableSearch) {
        requestBody.enable_search = true;
      }

      const stream = await this.aiClient.chat.completions.create(requestBody);

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content && onChunk) {
          onChunk(content);
        }
      }
    } catch (error) {
      console.error("流式AI调用失败:", error);
      throw error;
    }
  }

  /**
   * 🆕 支持工具调用的对话（非流式）
   * @param {Array} messages - 完整的消息历史
   * @param {Array} tools - 工具定义列表
   * @param {boolean} enableSearch - 是否启用联网搜索
   * @returns {Promise<Object>} { content, toolCalls, message }
   */
  async chatWithTools(messages, tools = [], enableSearch = true) {
    try {
      if (!Array.isArray(messages) || messages.length === 0) {
        throw new Error("消息历史不能为空");
      }

      const requestBody = {
        messages: messages,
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

  /**
   * 🆕 支持工具调用的流式对话（核心方法）
   * @param {Array} messages - 完整消息历史
   * @param {Array} tools - 工具定义列表
   * @param {Function} onChunk - 流式回调函数
   * @param {Object|boolean} options - { signal, maxTokens, enableSearch }
   * @returns {Promise<Object>} { content, toolCalls, message }
   */
  async chatWithToolsStream(
    messages,
    tools = [],
    onChunk,
    options = {}
  ) {
    try {
      const { enableSearch = false, signal, maxTokens = 800 } =
        typeof options === "boolean" ? { enableSearch: options } : options;

      // 构建请求体
      const requestBody = {
        messages: messages,
        model: process.env.AI_API_MODEL || "qwen3.7-plus",
        tools: tools,
        tool_choice: "auto",
        stream: true,
        max_tokens: maxTokens
      };

      if (enableSearch) {
        requestBody.enable_search = true;
      }

      // 发起流式请求（signal 用于超时/断开时中断）
      const stream = await this.aiClient.chat.completions.create(
        requestBody,
        signal ? { signal } : undefined
      );

      let fullContent = "";
      let toolCallsMap = new Map(); // 用于累积工具调用

      // 处理流式响应
      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;
        if (!delta) continue;

        // 处理文本内容 - 实时输出
        if (delta.content) {
          fullContent += delta.content;
          if (onChunk) {
            onChunk(delta.content);
          }
        }

        // 处理工具调用 - 累积数据
        if (delta.tool_calls) {
          for (const toolCall of delta.tool_calls) {
            const index = toolCall.index;

            if (!toolCallsMap.has(index)) {
              toolCallsMap.set(index, {
                id: toolCall.id || "",
                type: toolCall.type || "function",
                function: {
                  name: "",
                  arguments: ""
                }
              });
            }

            const existing = toolCallsMap.get(index);

            // 累积工具ID
            if (toolCall.id) {
              existing.id = toolCall.id;
            }

            // 累积函数名
            if (toolCall.function?.name) {
              existing.function.name += toolCall.function.name;
            }

            // 累积参数（可能分多个chunk）
            if (toolCall.function?.arguments) {
              existing.function.arguments += toolCall.function.arguments;
            }
          }
        }
      }

      // 转换Map为数组
      const toolCalls = Array.from(toolCallsMap.values());

      // 返回结果
      return {
        content: fullContent || null,
        toolCalls: toolCalls.length > 0 ? toolCalls : null,
        message: {
          role: "assistant",
          content: fullContent || null,
          tool_calls: toolCalls.length > 0 ? toolCalls : undefined
        }
      };
    } catch (error) {
      // 主动中断（超时 / 客户端断开）属预期行为，不打异常日志，保留原错误让上层判定
      const aborted =
        error?.name === "APIUserAbortError" ||
        error?.name === "AbortError" ||
        /aborted/i.test(error?.message || "");
      if (aborted) throw error;
      console.error("AI流式工具调用失败:", error);
      throw new Error(`AI服务异常: ${error.message}`);
    }
  }
}

export default AiTool;
