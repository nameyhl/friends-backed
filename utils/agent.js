import {
  TOOLS_DEFINITIONS as toolDefinitions,
  toolImplementations
} from "./agentTools.js";

import AiTool from "./aiTool.js";

// ============ 流式Agent类 ============
class AgentStream {
  constructor(config = {}) {
    this.aiTool = config.aiTool || new AiTool();
    this.model = config.model || process.env.AI_API_MODEL || "qwen3.7-plus";
    this.maxIterations = config.maxIterations || 10;
    this.temperature = config.temperature || 0.3;
    this.history = [];
    this.toolDefinitions = toolDefinitions;
    this.systemPrompt =
      config.systemPrompt ||
      "你是一个智能助手，可以调用工具来帮助用户完成任务。";
    this.toolMap = toolImplementations;
  }

  /**
   * 流式运行Agent
   * @param {string} userInput - 用户输入
   * @param {Function} onChunk - 流式输出回调
   * @param {Object} options - 可选配置
   * @returns {Promise<string>} 最终回复
   */
  async runStream(userInput, onChunk, options = {}) {
    // 添加系统提示
    if (this.history.length === 0 && this.systemPrompt) {
      this.history.push({
        role: "system",
        content: this.systemPrompt
      });
    }

    // 添加用户消息
    this.history.push({
      role: "user",
      content: userInput
    });

    let iteration = 0;
    let finalReply = "";

    while (iteration < this.maxIterations) {
      iteration++;

      try {
        // 调用流式AI
        const result = await this.aiTool.chatWithToolsStream(
          this.history,
          this.toolDefinitions,
          onChunk // 流式回调
        );

        // 保存AI回复到历史
        if (result.message) {
          this.history.push(result.message);
        }

        // 检查是否有工具调用
        if (result.toolCalls && result.toolCalls.length > 0) {
          // 如果有流式输出，先输出提示
          if (onChunk) {
            onChunk("\n\n🔧 正在执行工具...\n");
          }

          // 执行所有工具
          const toolResults = await Promise.all(
            result.toolCalls.map(async toolCall => {
              const funcName = toolCall.function.name;
              const funcArgs = JSON.parse(toolCall.function.arguments);

              if (this.toolMap[funcName]) {
                const output = await this.toolMap[funcName](funcArgs);

                // 输出工具执行结果（可选）
                if (onChunk) {
                  onChunk(`\n📦 工具 ${funcName} 执行完成\n`);
                }

                return {
                  tool_call_id: toolCall.id,
                  role: "tool",
                  content: output
                };
              } else {
                return {
                  tool_call_id: toolCall.id,
                  role: "tool",
                  content: `❌ 错误：未知工具 "${funcName}"`
                };
              }
            })
          );

          // 将工具结果添加到历史
          this.history.push(...toolResults);

          // 继续循环
          continue;
        }

        // 没有工具调用，返回最终回复
        finalReply = result.content || "抱歉，我没有生成回复。";
        this.history = [];
        return finalReply;
      } catch (error) {
        console.error("❌ Agent执行错误:", error);
        const errorMsg = `执行失败：${error.message}`;
        if (onChunk) {
          onChunk(`\n❌ ${errorMsg}`);
        }
        return errorMsg;
      }
    }

    const timeoutMsg = "⚠️ 达到最大迭代次数，任务未完成。";
    if (onChunk) {
      onChunk(`\n${timeoutMsg}`);
    }
    return timeoutMsg;
  }

  /**
   * 重置对话
   */
  reset() {
    this.history = [];
  }

  /**
   * 获取历史
   */
  getHistory() {
    return this.history;
  }
}
export default AgentStream;
