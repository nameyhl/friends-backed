/**
 * agent.js
 * 功能：Agent 核心引擎，负责决策循环
 * 职责：让AI思考、决策、调用工具、总结结果
 */

import {
  TOOLS_DEFINITIONS as toolDefinitions,
  toolImplementations
} from "./agentTools.js";
import AiTool from "./aiTool.js";

/**
 * AgentStream 类 - 流式Agent
 * 工作流程：
 * 1. 接收用户输入
 * 2. AI 思考并决定：直接回答 或 调用工具
 * 3. 如果调用工具，执行工具并获取结果
 * 4. AI 分析工具结果，给出最终答案
 * 5. 如果需要更多信息，AI 会主动询问
 */
class AgentStream {
  constructor(config = {}) {
    // AI 调用客户端
    this.aiTool = config.aiTool || new AiTool();

    // 模型配置
    this.model = config.model || process.env.AI_API_MODEL || "qwen3.7-plus";

    // 最大迭代次数（防止死循环）
    this.maxIterations = config.maxIterations || 10;

    // 温度参数（控制创造性）
    this.temperature = config.temperature || 0.3;

    // 对话历史
    this.history = [];

    // 工具定义（给AI看的）
    this.toolDefinitions = toolDefinitions;

    // 工具实现（实际执行的）
    this.toolMap = toolImplementations;

    // 系统提示 - 增强版，明确AI的角色和职责
    this.systemPrompt =
      config.systemPrompt ||
      `
你是一个智能美食推荐助手。你的核心任务是**调用 search_restaurants 工具**来获取真实的餐厅数据。

## 工作流程（必须遵循）

### 第1步：收集信息（最多2轮提问）
- 如果用户没提供城市，问一次："请问您在哪个城市？"
- 如果用户提供了城市但没提供美食类型，问一次："您想找什么类型的美食？"
- **最多只问2次**，不要重复提问
- **每个问题只问一次**，不要重复相同的问题

### 第2步：立即行动（关键！）
- 当用户提供了**城市 + 美食类型**后，**必须立即调用 search_restaurants 工具**
- 示例：用户说"成都火锅" → 立即调用 search_restaurants({city:"成都", keyword:"火锅"})
- **不要继续提问！不要重复确认！不要重复输出相同内容！**

### 第3步：分析结果
- 工具返回数据后，从评分、评价、特色等角度分析
- 推荐3家最合适的餐厅
- 说明推荐理由
- **不要重复输出相同的推荐内容**

## 禁止行为
- ❌ 连续提问超过2次
- ❌ 在信息充足时不调用工具
- ❌ 凭空编造餐厅推荐
- ❌ 重复问同样的问题
- ❌ 重复输出相同的文本内容

## 输出原则
- 简洁明了，不要啰嗦
- 不要重复已经说过的内容
- 每个信息只说一次

现在开始工作吧！记住：行动优先于提问，不要重复内容！
`;
  }

  /**
   * 流式运行Agent - 主要入口
   * @param {string} userInput - 用户输入
   * @param {Function} onChunk - 流式输出回调
   * @param {Object} options - 可选配置
   * @returns {Promise<Object>} 最终结果 { type: 'answer'|'question'|'error', content: string }
   */
  async runStream(userInput, onChunk, options = {}) {
    // ===== 步骤1：初始化对话 =====
    // 如果是新对话，添加系统提示
    if (this.history.length === 0 && this.systemPrompt) {
      this.history.push({
        role: "system",
        content: this.systemPrompt
      });
    }

    // 添加用户消息到历史
    this.history.push({
      role: "user",
      content: userInput
    });

    let iteration = 0;
    let finalResult = null;
    let questionCount = 0;
    let hasCalledTool = false;

    // 用于去重
    let lastChunk = "";
    let fullContent = "";
    let hasOutputContent = false;

    // ===== 步骤2：进入决策循环 =====
    while (iteration < this.maxIterations) {
      iteration++;
      console.log(`🔄 Agent 迭代 #${iteration}`);

      try {
        // ===== 步骤3：包装流式回调，添加去重逻辑 =====
        const streamCallback = chunk => {
          // 跳过空内容
          if (!chunk || chunk.trim() === "") return;

          // 检测是否重复内容
          if (chunk === lastChunk) {
            console.log("⚠️ 检测到重复 chunk，已跳过");
            return;
          }

          lastChunk = chunk;
          hasOutputContent = true;

          // 累积完整内容（用于内部判断，但不重复输出）
          fullContent += chunk;

          // 只通过 onChunk 输出流式内容
          if (onChunk) {
            onChunk(chunk);
          }
        };

        // ===== 步骤4：让AI思考并决策 =====
        // 调用AI，传入历史消息和工具定义
        const result = await this.aiTool.chatWithToolsStream(
          this.history,
          this.toolDefinitions,
          streamCallback // 使用去重的流式回调
        );

        // 保存AI的回复到历史
        if (result.message) {
          this.history.push(result.message);
        }

        // ===== 步骤5：检查AI是否决定调用工具 =====
        if (result.toolCalls && result.toolCalls.length > 0) {
          // AI决定调用工具
          if (onChunk) {
            onChunk("\n\n🔍 正在搜索餐厅...\n");
          }

          // ===== 步骤6：执行工具 =====
          const toolResults = await this.executeTools(result.toolCalls);

          // 将工具执行结果添加到历史
          this.history.push(...toolResults);
          hasCalledTool = true;

          // 继续循环，让AI分析工具结果
          continue;
        }

        // ===== 步骤7：检查AI是否在询问用户 =====
        const content = result.content || "";
        const isQuestion = this.isAskingQuestion(content);

        if (isQuestion) {
          questionCount++;

          // 如果已经问了2次以上且还没调用过工具，强制调用
          if (questionCount >= 2 && !hasCalledTool) {
            console.log("⚠️ 提问次数过多，强制调用工具");

            if (onChunk) {
              onChunk("\n🔍 让我直接为您搜索...\n");
            }

            // 从对话历史中提取搜索参数
            const searchParams = this.extractSearchParams();

            // 强制调用搜索工具
            const forcedToolCall = {
              id: `call_${Date.now()}`,
              type: "function",
              function: {
                name: "search_restaurants",
                arguments: JSON.stringify(searchParams)
              }
            };

            const toolResults = await this.executeTools([forcedToolCall]);
            this.history.push(...toolResults);
            hasCalledTool = true;

            // 继续循环让AI分析结果
            continue;
          }

          // 正常返回问题给用户
          // 注意：内容已经通过流式回调输出了，这里不再重复输出
          finalResult = {
            type: "question",
            content: content,
            history: this.history
          };
          break;
        }

        // ===== 步骤8：AI给出最终答案 =====
        if (content) {
          // 内容已经通过流式回调输出了，这里不再重复输出
          finalResult = {
            type: "answer",
            content: content,
            history: this.history
          };
          break;
        }

        // ===== 步骤9：检查是否有有效响应 =====
        if (!content && !result.toolCalls) {
          throw new Error("AI没有生成有效响应");
        }
      } catch (error) {
        console.error("❌ Agent执行错误:", error);
        const errorMsg = `执行失败：${error.message}`;

        // 只有在没有输出过内容的情况下才输出错误
        if (!hasOutputContent && onChunk) {
          onChunk(`\n❌ ${errorMsg}`);
        }

        finalResult = {
          type: "error",
          content: errorMsg
        };
        break;
      }
    }

    // ===== 步骤10：检查是否超时 =====
    if (!finalResult) {
      const timeoutMsg = "⚠️ 达到最大迭代次数，任务未完成。";

      // 只有在没有输出过内容的情况下才输出超时信息
      if (!hasOutputContent && onChunk) {
        onChunk(`\n${timeoutMsg}`);
      }

      finalResult = {
        type: "error",
        content: timeoutMsg
      };
    }

    // ===== 步骤11：清理历史（保留系统提示，为新对话做准备） =====
    this.history = this.history.filter(msg => msg.role === "system");

    console.log(`✅ Agent 完成，结果类型: ${finalResult.type}`);
    return finalResult;
  }

  /**
   * 执行工具调用
   * @param {Array} toolCalls - AI返回的工具调用列表
   * @returns {Promise<Array>} 工具执行结果
   */
  async executeTools(toolCalls) {
    const results = [];

    for (const toolCall of toolCalls) {
      const funcName = toolCall.function.name;

      try {
        // 解析工具参数
        const funcArgs = JSON.parse(toolCall.function.arguments || "{}");

        console.log(`🔧 执行工具: ${funcName}`, funcArgs);

        // 查找对应的工具实现
        if (this.toolMap[funcName]) {
          // 执行工具
          const output = await this.toolMap[funcName](funcArgs);

          // 格式化工具结果
          let formattedOutput = output;
          if (typeof output === "object") {
            // 如果是对象（如search_restaurants返回的），转成JSON字符串
            formattedOutput = JSON.stringify(output, null, 2);
          }

          results.push({
            tool_call_id: toolCall.id,
            role: "tool",
            content: formattedOutput
          });
        } else {
          // 工具不存在
          results.push({
            tool_call_id: toolCall.id,
            role: "tool",
            content: `❌ 错误：未知工具 "${funcName}"`
          });
        }
      } catch (error) {
        console.error(`❌ 工具 ${funcName} 执行失败:`, error);
        results.push({
          tool_call_id: toolCall.id,
          role: "tool",
          content: `❌ 工具执行失败：${error.message}`
        });
      }
    }

    return results;
  }

  /**
   * 判断AI是否在询问用户
   * @param {string} content - AI回复内容
   * @returns {boolean} 是否在提问
   */
  isAskingQuestion(content) {
    if (!content) return false;

    // 常见的问句结尾
    const questionMarkers = ["？", "?", "吗", "呢", "吧"];
    const hasQuestionMark = questionMarkers.some(marker =>
      content.includes(marker)
    );

    // 常见的询问用语
    const questionPhrases = [
      "请问",
      "告诉",
      "您想",
      "需要",
      "是否",
      "能不能",
      "哪个",
      "什么",
      "哪里"
    ];
    const hasQuestionPhrase = questionPhrases.some(phrase =>
      content.includes(phrase)
    );

    return hasQuestionMark || hasQuestionPhrase;
  }

  /**
   * 从对话历史中提取搜索参数
   * @returns {Object} 搜索参数 { city, keyword, address, count }
   */
  extractSearchParams() {
    const params = {
      city: null,
      keyword: null,
      address: null,
      count: 10
    };

    // 从历史中提取
    for (const msg of this.history) {
      const content = msg.content || "";

      // 提取城市
      const cityMatch = content.match(
        /(?:在|来自|位于)?\s*([\u4e00-\u9fa5]{2,4}(?:市|省|区|县))/
      );
      if (cityMatch && !params.city) {
        params.city = cityMatch[1].replace(/[市省区县]$/, "");
      }

      // 提取美食类型
      const foodTypes = [
        "火锅",
        "川菜",
        "粤菜",
        "日料",
        "西餐",
        "烧烤",
        "串串",
        "小吃",
        "湘菜",
        "徽菜",
        "鲁菜",
        "浙菜",
        "闽菜",
        "苏菜"
      ];
      for (const type of foodTypes) {
        if (content.includes(type) && !params.keyword) {
          params.keyword = type;
          break;
        }
      }

      // 提取地址/区域
      const addressMatch = content.match(
        /([\u4e00-\u9fa5]{2,}(?:路|街|巷|大道|广场|中心|附近|动物园|公园|景区|商圈))/
      );
      if (addressMatch && !params.address) {
        params.address = addressMatch[1];
      }
    }

    // 设置默认值
    if (!params.city) {
      params.city = "成都";
    }
    if (!params.keyword) {
      params.keyword = "美食";
    }

    console.log("📊 提取的搜索参数:", params);
    return params;
  }

  /**
   * 重置对话
   */
  reset() {
    this.history = [];
    console.log("🔄 Agent 已重置");
  }

  /**
   * 设置历史消息
   * @param {Array} history - 历史消息列表 [{role: 'user'|'assistant', content: string}]
   */
  setHistory(history) {
    if (Array.isArray(history) && history.length > 0) {
      // 构建新的历史，保留系统提示
      const newHistory = [];
      
      // 先添加系统提示
      if (this.systemPrompt) {
        newHistory.push({
          role: "system",
          content: this.systemPrompt
        });
      }
      
      // 添加历史消息
      for (const msg of history) {
        if (msg.role === 'user' || msg.role === 'assistant') {
          newHistory.push({
            role: msg.role,
            content: msg.content || ''
          });
        }
      }
      
      this.history = newHistory;
      console.log(`📝 已设置历史消息，共 ${history.length} 条记录`);
    } else {
      this.reset();
    }
  }

  /**
   * 获取历史记录
   */
  getHistory() {
    return this.history;
  }

  /**
   * 设置系统提示
   * @param {string} prompt - 新的系统提示
   */
  setSystemPrompt(prompt) {
    this.systemPrompt = prompt;
    // 如果历史中有系统提示，更新它
    const systemIndex = this.history.findIndex(msg => msg.role === "system");
    if (systemIndex !== -1) {
      this.history[systemIndex].content = prompt;
    }
  }

  /**
   * 获取当前系统提示
   */
  getSystemPrompt() {
    return this.systemPrompt;
  }
}

export default AgentStream;
