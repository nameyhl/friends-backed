/**
 * agentTools.js
 * 功能：定义所有工具的执行逻辑（纯函数，不包含AI决策）
 * 职责：只负责执行具体的操作，返回原始数据
 */

import * as fs from "fs/promises";
import path from "path";
import axios from "axios";

// ============ 工具定义（给AI看的说明书） ============

/**
 * 工具定义数组 - 告诉AI有哪些工具可用
 * 每个工具包含：名称、描述、参数schema
 */
export const TOOLS_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "read_file",
      description: "读取指定路径的文件内容，返回文本内容",
      parameters: {
        type: "object",
        properties: {
          file_path: {
            type: "string",
            description: "文件的绝对路径或相对路径"
          }
        },
        required: ["file_path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description: "将内容写入指定文件（会覆盖原有内容）",
      parameters: {
        type: "object",
        properties: {
          file_path: {
            type: "string",
            description: "文件的绝对路径或相对路径"
          },
          content: {
            type: "string",
            description: "要写入的文件内容"
          }
        },
        required: ["file_path", "content"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "list_directory",
      description: "列出目录下的所有文件和子文件夹",
      parameters: {
        type: "object",
        properties: {
          dir_path: {
            type: "string",
            description: "目录的绝对路径或相对路径，默认为当前目录"
          }
        },
        required: ["dir_path"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "exec_command",
      description: "执行Shell命令并返回输出结果",
      parameters: {
        type: "object",
        properties: {
          command: {
            type: "string",
            description: '要执行的Shell命令，例如 "ls -la"'
          }
        },
        required: ["command"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "search_restaurants",
      description:
        "搜索餐厅，返回餐厅的原始数据（名称、地址、评分、人均消费、电话等）",
      parameters: {
        type: "object",
        properties: {
          city: {
            type: "string",
            description: "城市名称，如：'北京'、'上海'。用于约束搜索范围"
          },
          address: {
            type: "string",
            description:
              "具体地址或地标，如：'外滩'、'春熙路'。需配合 city 使用"
          },
          location: {
            type: "string",
            description:
              "经纬度坐标，格式：'经度,纬度'，如 '116.481488,39.990464'"
          },
          keyword: {
            type: "string",
            description: "美食关键词，如：'火锅'、'川菜'、'日料'"
          },
          radius: {
            type: "number",
            description: "搜索半径（米），默认5000米，范围500-50000米"
          },
          count: {
            type: "number",
            description: "返回的美食数量，默认10条，最大20条"
          }
        },
        required: [] // 所有参数都是可选的
      }
    }
  }
];

// ============ 工具实现（真正执行操作的函数） ============

/**
 * 工具执行器 - 包含所有工具的具体实现
 * 注意：这些函数只返回原始数据，不包含AI分析
 */
export const toolImplementations = {
  /**
   * 读取文件
   * @param {Object} args - { file_path: string }
   * @returns {Promise<string>} 文件内容
   */
  read_file: async args => {
    try {
      const content = await fs.readFile(args.file_path, "utf-8");
      return `✅ 文件读取成功：\n${content}`;
    } catch (error) {
      return `❌ 读取失败：${error.message}`;
    }
  },

  /**
   * 写入文件
   * @param {Object} args - { file_path: string, content: string }
   * @returns {Promise<string>} 操作结果
   */
  write_file: async args => {
    try {
      await fs.writeFile(args.file_path, args.content, "utf-8");
      return `✅ 文件写入成功：${args.file_path}`;
    } catch (error) {
      return `❌ 写入失败：${error.message}`;
    }
  },

  /**
   * 列出目录内容
   * @param {Object} args - { dir_path: string }
   * @returns {Promise<string>} 目录列表
   */
  list_directory: async args => {
    try {
      const dirPath = args.dir_path || ".";
      const items = await fs.readdir(dirPath, { withFileTypes: true });

      // 格式化文件列表
      const results = await Promise.all(
        items.map(async item => {
          const fullPath = path.join(dirPath, item.name);
          let size = "";
          let icon = item.isDirectory() ? "📁" : "📄";

          if (item.isFile()) {
            try {
              const stats = await fs.stat(fullPath);
              const sizeInBytes = stats.size;
              if (sizeInBytes < 1024) {
                size = ` (${sizeInBytes} B)`;
              } else if (sizeInBytes < 1024 * 1024) {
                size = ` (${(sizeInBytes / 1024).toFixed(1)} KB)`;
              } else {
                size = ` (${(sizeInBytes / (1024 * 1024)).toFixed(1)} MB)`;
              }
            } catch (e) {
              size = " (无法读取大小)";
            }
          }

          return `${icon} ${item.name}${size}`;
        })
      );

      const result = results.join("\n");
      const totalFiles = items.filter(i => i.isFile()).length;
      const totalDirs = items.filter(i => i.isDirectory()).length;

      return `✅ 目录列表（共 ${items.length} 项，${totalFiles} 个文件，${totalDirs} 个文件夹）：\n${result}`;
    } catch (error) {
      return `❌ 读取目录失败：${error.message}`;
    }
  },

  /**
   * 执行Shell命令
   * @param {Object} args - { command: string }
   * @returns {Promise<string>} 命令输出
   */
  exec_command: async args => {
    try {
      const { exec } = await import("child_process");
      const { promisify } = await import("util");
      const execAsync = promisify(exec);
      const { stdout, stderr } = await execAsync(args.command);
      if (stderr) return `⚠️ 命令执行有警告：\n${stderr}`;
      return `✅ 命令执行成功：\n${stdout}`;
    } catch (error) {
      return `❌ 命令执行失败：${error.message}`;
    }
  },

  /**
   * 🆕 搜索餐厅 - 只返回原始数据，不包含AI分析
   * @param {Object} args - 搜索参数
   * @returns {Promise<Object>} 餐厅原始数据
   */
  search_restaurants: async args => {
    try {
      const { city, address, location, keyword, radius, count } = args;

      // 检查是否有足够的搜索条件
      if (!city && !address && !location && !keyword) {
        return {
          success: false,
          error: "请至少提供一个查询条件：城市、地址、坐标、或关键词",
          data: []
        };
      }

      // 调用高德API获取原始数据
      const foodList = await getFoodData({
        city,
        address,
        location,
        keyword,
        radius,
        count
      });

      if (!foodList || foodList.length === 0) {
        return {
          success: false,
          error: `未找到相关美食`,
          data: [],
          searchParams: { city, address, location, keyword }
        };
      }

      // 返回原始数据，让AI来分析
      return {
        success: true,
        data: foodList,
        total: foodList.length,
        searchParams: { city, address, location, keyword }
      };
    } catch (error) {
      return {
        success: false,
        error: `搜索失败：${error.message}`,
        data: []
      };
    }
  }
};

// ============ 辅助函数（内部使用） ============

/**
 * 从高德API获取美食数据
 * @param {Object} params - 搜索参数
 * @returns {Promise<Array>} 餐厅列表
 */
const getFoodData = async ({
  city,
  address,
  location,
  keyword,
  radius,
  count
}) => {
  const apiUrl = process.env.AMAP_API_URL;
  const apiKey = process.env.AMAP_API_KEY;

  if (!apiUrl || !apiKey) {
    throw new Error("高德地图 API 未配置（AMAP_API_URL / AMAP_API_KEY）");
  }

  const displayCount = Math.min(Math.max(count || 10, 1), 20);
  const searchRadius = Math.min(Math.max(radius || 5000, 500), 50000);
  const kw = keyword || "美食";

  try {
    // 如果有坐标，优先按坐标搜索
    if (location) {
      return await searchAround(
        apiUrl,
        apiKey,
        location,
        searchRadius,
        kw,
        displayCount,
        city
      );
    }

    // 如果有城市或地址，先转成坐标再搜索
    if (city || address) {
      const geoAddress = address || city;
      const geoParams = {
        address: geoAddress,
        key: apiKey
      };
      if (city) geoParams.city = city;

      const geoResponse = await axios.get(`${apiUrl}/geocode/geo`, {
        params: geoParams
      });

      const geocodes = geoResponse.data.geocodes;
      if (!geocodes || geocodes.length === 0) {
        const target = city ? city + (address ? " " + address : "") : address;
        throw new Error(`未找到地点「${target}」的地理坐标`);
      }

      const loc = geocodes[0].location;
      return await searchAround(
        apiUrl,
        apiKey,
        loc,
        searchRadius,
        kw,
        displayCount,
        city
      );
    }

    // 否则按关键词搜索
    return await searchByText(apiUrl, apiKey, kw, displayCount, city);
  } catch (error) {
    if (error.response) {
      throw new Error(
        `高德地图API请求失败：${error.response.data?.info || error.message}`
      );
    }
    throw error;
  }
};

/**
 * 周边搜索
 */
const searchAround = async (
  apiUrl,
  apiKey,
  location,
  radius,
  keyword,
  count,
  city
) => {
  const params = {
    location,
    key: apiKey,
    radius,
    offset: count,
    keywords: keyword,
    extensions: "all",
    sortrule: "weight"
  };
  if (city) params.city = city;

  const response = await axios.get(`${apiUrl}/place/around`, { params });

  if (response.data.status !== "1") {
    throw new Error(`高德API返回错误：${response.data.info}`);
  }

  return response.data.pois || [];
};

/**
 * 文本搜索
 */
const searchByText = async (apiUrl, apiKey, keyword, count, city) => {
  const params = {
    keywords: keyword,
    key: apiKey,
    offset: count,
    extensions: "all"
  };
  if (city) params.city = city;

  const response = await axios.get(`${apiUrl}/place/text`, { params });

  if (response.data.status !== "1") {
    throw new Error(`高德API返回错误：${response.data.info}`);
  }

  return response.data.pois || [];
};
