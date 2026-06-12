class LoggerConfig {
  constructor() {
    this.log = console.log;
    this.error = console.error;
    this.warn = console.warn;
  }

  /**
   * 记录错误日志
   * @param {*} message 错误信息
   */
  logError(message) {
    let time = new Date().toLocaleString().replaceAll("/", "-");
    this.error(`[${time}] : ${message}`);
  }
  /**
   * 记录警告日志
   * @param {*} message 警告信息
   */
  logWarn(message) {
    let time = new Date().toLocaleString().replaceAll("/", "-");
    this.warn(`[${time}] :  ${message}`);
  }
  /**
   * 记录信息日志
   * @param {*} message 信息
   */
  logInfo(message) {
    let time = new Date().toLocaleString().replaceAll("/", "-");
    this.log(`[${time}] :  ${message}`);
  }
}
export default LoggerConfig;
