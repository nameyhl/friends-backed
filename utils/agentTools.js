import * as fs from "fs/promises";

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
    description: "获取指定城市的周边美食",
    parameters: {
      type: "object",
      properties: {
        city: {
          type: "string",
          description: "要查询的城市的名称"
        }
      },
      required: ["city"]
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
      const { city } = args;
      const food = await getFood(city);
      return `✅ 美食信息：${food}`;
    } catch (error) {
      return `❌ 获取美食失败：${error.message}`;
    }
  }
};
