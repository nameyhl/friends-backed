const c = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  gray: "\x1b[90m"
};
class LoggerConfig {
  constructor() {
    this.log = console.log;
    this.error = console.error;
    this.warn = console.warn;
    this.style = c;
  }

  /**
   * 记录错误日志
   * @param {*} error 错误信息或Error对象
   */
  logError(error) {
    let time = new Date().toLocaleString().replaceAll("/", "-");
    let message = "";
    let stack = "";

    if (error instanceof Error) {
      message = error.message;
      stack = error.stack || "";
    } else {
      message = String(error);
      stack = new Error().stack || "";
    }

    const stackLines = stack.split("\n").slice(2);
    const callerInfo = stackLines.length > 0 ? stackLines[0].trim() : "";
    const fileInfo =
      callerInfo.match(/at\s+(.+?)\s+\((.+?):(\d+):(\d+)\)/) ||
      callerInfo.match(/at\s+(.+?):(\d+):(\d+)/);

    let location = "";
    if (fileInfo) {
      const filePath = fileInfo[fileInfo.length - 3];
      const line = fileInfo[fileInfo.length - 2];
      const column = fileInfo[fileInfo.length - 1];
      const fileName = filePath.split(/[\\/]/).pop();
      location = `${c.blue}${fileName}:${line}:${column}${c.reset}`;
    }

    this.error(`[${time}] : ${c.red}[error] ${c.reset} ${message}`);
    if (location) {
      this.error(`[${time}] : ${c.gray} ${c.reset} 位置: ${location}`);
    }
    if (stackLines.length > 0) {
      this.error(`[${time}] : ${c.gray} ${c.reset} 调用栈:`);
      stackLines.forEach((line, index) => {
        if (index < 5) {
          this.error(`[${time}] : ${c.gray} ${c.reset}  ${line.trim()}`);
        }
      });
    }
  }
  /**
   * 记录警告日志
   * @param {*} message 警告信息
   */
  logWarn(message) {
    let time = new Date().toLocaleString().replaceAll("/", "-");
    this.warn(`[${time}] : ${c.yellow}[warn] ${c.reset} ${message}`);
  }
  /**
   * 记录信息日志
   * @param {*} message 信息
   */
  logInfo(message) {
    let time = new Date().toLocaleString().replaceAll("/", "-");
    this.log(`[${time}] : ${c.green}[info] ${c.reset} ${message}`);
  }
}
export default LoggerConfig;
