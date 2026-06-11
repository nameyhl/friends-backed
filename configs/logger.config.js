class LoggerConfig {
  constructor() {
    this.log = console.log;
    this.error = console.error;
    this.warn = console.warn;
  }

  /**
   * 记录日志
   * @param {*} message 日志信息
   */
  log(message) {
    this.log(`[${new Date().toISOString()}] : ${message}`);
  }
  /**
   * 记录错误日志
   * @param {*} message 错误信息
   */
  error(message) {
    this.error(`[${new Date().toISOString()}] : ${message}`);
  }
  /**
   * 记录警告日志
   * @param {*} message 警告信息
   */
  warn(message) {
    this.warn(`[${new Date().toISOString()}] :  ${message}`);
  }
}
export default LoggerConfig;
