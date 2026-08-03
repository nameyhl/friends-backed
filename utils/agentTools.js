import * as fs from "fs/promises";
import path from "path";
import axios from "axios";

// ============ 工具定义 ============
// 读取文件
const TOOL_READ_FILE = {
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
};

// 写入文件
const TOOL_WRITE_FILE = {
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
};

// 列出目录
const TOOL_LIST_DIRECTORY = {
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
};

// 执行Shell命令（谨慎使用）
const TOOL_EXEC_COMMAND = {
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
};

// 获取周边美食
const TOOL_GET_FOOD = {
  type: "function",
  function: {
    name: "get_food",
    description:
      "查找美食餐厅。支持按城市、具体地址、经纬度坐标、或纯关键词搜索",
    parameters: {
      type: "object",
      properties: {
        city: {
          type: "string",
          description:
            "城市名称，可选。如：'北京'、'上海'、'广州'。用于约束搜索范围，提高定位精度"
        },
        address: {
          type: "string",
          description:
            "具体地址或地标，可选。如：'外滩'、'春熙路'、'西湖'。需配合 city 使用以精确定位，单独使用时也可自动匹配"
        },
        location: {
          type: "string",
          description:
            "经纬度坐标，可选。格式：'经度,纬度'，如 '116.481488,39.990464'。提供此参数时直接按坐标周边搜索"
        },
        keyword: {
          type: "string",
          description:
            "美食关键词，可选。如：'火锅'、'川菜'、'日料'、'烧烤'、'甜品'。配合 city/address 使用可在指定范围内搜索特定类型"
        },
        radius: {
          type: "number",
          description:
            "搜索半径（米），可选。默认5000米，范围500-50000米。仅在提供 city/address/location 时生效"
        },
        count: {
          type: "number",
          description: "返回的美食数量，可选。默认10条，最大20条"
        }
      },
      required: []
    }
  }
};

// 所有工具定义列表（传给AI）
export const TOOLS_DEFINITIONS = [
  TOOL_READ_FILE,
  TOOL_WRITE_FILE,
  TOOL_LIST_DIRECTORY,
  TOOL_EXEC_COMMAND,
  TOOL_GET_FOOD
];

// ============ 工具实现（真正执行的函数） ============
export const toolImplementations = {
  read_file: async args => {
    try {
      const content = await fs.readFile(args.file_path, "utf-8");
      return `✅ 文件读取成功：\n${content}`;
    } catch (error) {
      return `❌ 读取失败：${error.message}`;
    }
  },

  write_file: async args => {
    try {
      await fs.writeFile(args.file_path, args.content, "utf-8");
      return `✅ 文件写入成功：${args.file_path}`;
    } catch (error) {
      return `❌ 写入失败：${error.message}`;
    }
  },

  list_directory: async args => {
    try {
      const dirPath = args.dir_path || ".";
      const items = await fs.readdir(dirPath, { withFileTypes: true });
      // 获取每个文件的详细信息
      const results = await Promise.all(
        items.map(async item => {
          const fullPath = path.join(dirPath, item.name);
          let size = "";
          let icon = item.isDirectory() ? "📁" : "📄";

          if (item.isFile()) {
            try {
              const stats = await fs.stat(fullPath);
              const sizeInBytes = stats.size;
              // 格式化文件大小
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

  // 获取周边美食
  get_food: async args => {
    try {
      const { city, address, location, keyword, radius, count } = args;

      if (!city && !address && !location && !keyword) {
        return "❌ 请至少提供一个查询条件：城市、地址、坐标、或关键词";
      }

      const foodList = await getFood({
        city,
        address,
        location,
        keyword,
        radius,
        count
      });

      if (!foodList || foodList.length === 0) {
        const hint = buildSearchHint(city, address, location, keyword);
        return `😋 未找到${hint}相关的美食，建议换一个关键词试试`;
      }

      const displayCount = Math.min(count || 10, foodList.length);
      const hint = buildSearchHint(city, address, location, keyword);
      const results = foodList.slice(0, displayCount).map((item, idx) => {
        const bizExt = item.biz_ext || {};
        const rating = bizExt.rating ? `评分 ${bizExt.rating}分` : "";
        const cost = bizExt.cost ? `人均¥${bizExt.cost}` : "";
        const tel = item.tel ? `📞 ${item.tel}` : "";
        const addr = item.address ? `📍 ${item.address}` : "";
        const tags = [rating, cost].filter(Boolean).join(" · ");

        return `  ${idx + 1}. ${item.name}
     ${tags ? "⭐ " + tags : ""}
     ${addr}
     ${tel}`;
      });

      return `🍜 为您找到${hint}的美食TOP${displayCount}：\n\n${results.join(
        "\n\n"
      )}`;
    } catch (error) {
      return `❌ 获取美食失败：${error.message}`;
    }
  }
};

// ==== 工具方法（工具内使用的辅助方法） ====
const buildSearchHint = (city, address, location, keyword) => {
  const parts = [];
  if (keyword) parts.push(`「${keyword}」`);
  if (city && address) parts.push(`「${city} ${address}」周边`);
  else if (city) parts.push(`「${city}」周边`);
  else if (address) parts.push(`「${address}」周边`);
  if (location) parts.push(`坐标(${location})周边`);
  return parts.join("");
};

const getFood = async ({ city, address, location, keyword, radius, count }) => {
  const apiUrl = process.env.AMAP_API_URL;
  const apiKey = process.env.AMAP_API_KEY;

  if (!apiUrl || !apiKey) {
    throw new Error("高德地图 API 未配置（AMAP_API_URL / AMAP_API_KEY）");
  }

  const displayCount = Math.min(Math.max(count || 10, 1), 20);
  const searchRadius = Math.min(Math.max(radius || 5000, 500), 50000);
  const kw = keyword || "美食";

  try {
    if (location) {
      return searchAround(
        apiUrl,
        apiKey,
        location,
        searchRadius,
        kw,
        displayCount,
        city
      );
    }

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
      return searchAround(
        apiUrl,
        apiKey,
        loc,
        searchRadius,
        kw,
        displayCount,
        city
      );
    }

    return searchByText(apiUrl, apiKey, kw, displayCount, city);
  } catch (error) {
    if (error.response) {
      throw new Error(
        `高德地图API请求失败：${error.response.data?.info || error.message}`
      );
    }
    throw error;
  }
};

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
