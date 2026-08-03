import {
  TOOLS_DEFINITIONS as toolDefinitions,
  toolImplementations
} from "./agentTools.js";

import AiTool from "./aiTool.js";

class Agent {
  constructor(option) {
    this.aiTool = option.aiTool;
    this.model = option.model || process.env.AI_API_MODEL || "qwen3.7-plus";
    this.maxIterations = option.maxIterations || 10;
    this.temperature = option.temperature || 0.3;
    this.history = []; // 对话历史
    this.toolDefinitions = option.toolDefinitions || toolDefinitions;
    this.systemPrompt =
      option.systemPrompt ||
      "你是一个智能助手，可以调用工具来帮助用户完成任务。" +
        "当用户提出需求时，请分析需要调用哪个工具，" +
        "如果不需要工具，直接回答用户的问题。";

    // 工具名称到实现函数的映射
    this.toolMap = option.toolMap || toolImplementations;
  }

  /**
   * @function run
   * @description 运行Agent，处理用户输入并调用工具
   * @param {string} userInput - 用户输入
   * @param {Object} options - 可选配置
   * @returns {Promise<string>} 最终回复
   */
  async run(userInput, options = {}) {
    // 1. 添加用户消息到历史
    this.history.push({
      role: "user",
      content: userInput
    });

    let iteration = 0;

    while (iteration < this.maxIterations) {
      iteration++;
      console.log(`\n🔄 迭代 ${iteration}/${this.maxIterations}`);

      try {
        // 2. 调用AI，传入完整历史
        const result = await this.aiTool.chatWithTools(
          this.history, // ✅ 完整历史，包含用户消息
          this.toolDefinitions,
          options.enableSearch !== false
        );

        // 3. 将AI的回复添加到历史
        this.history.push(result.message);

        // 4. 如果有工具调用
        if (result.toolCalls && result.toolCalls.length > 0) {
          const toolResults = await Promise.all(
            result.toolCalls.map(async toolCall => {
              const funcName = toolCall.function.name;
              const funcArgs = JSON.parse(toolCall.function.arguments);
              console.log(`🔧 调用工具: ${funcName}`, funcArgs);

              if (this.toolMap[funcName]) {
                const output = await this.toolMap[funcName](funcArgs);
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

          // 5. 将工具结果添加到历史
          this.history.push(...toolResults);
          continue; // 继续循环
        }

        // 6. 没有工具调用，返回最终回复
        const finalReply = result.content || "抱歉，我没有生成回复。";
        console.log("✅ 最终回复:", finalReply);
        return finalReply;
      } catch (error) {
        console.error("❌ Agent执行错误:", error);
        return `执行失败：${error.message}`;
      }
    }

    return "⚠️ 达到最大迭代次数，任务未完成。";
  }

  /**
   * 重置对话历史
   */
  reset() {
    this.history = [];
    console.log("🧹 对话已重置");
  }

  /**
   * 获取历史记录
   */
  getHistory() {
    return this.history;
  }

  /**
   * 添加自定义工具
   */
  addTool(name, definition, implementation) {
    // 添加到工具定义列表
    this.toolDefinitions.push({
      type: "function",
      function: definition
    });
    // 添加到实现映射
    this.toolMap[name] = implementation;
  }
}
export default Agent;
