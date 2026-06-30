import LoggerConfig from "../configs/logger.config.js";

describe("LoggerConfig", () => {
  describe("logError", () => {
    it("should log error message", () => {
      const logger = new LoggerConfig();
      expect(() => {
        logger.logError("测试错误");
      }).not.toThrow();
    });
  });

  describe("logWarn", () => {
    it("should log warning message", () => {
      const logger = new LoggerConfig();
      expect(() => {
        logger.logWarn("测试警告");
      }).not.toThrow();
    });
  });

  describe("logInfo", () => {
    it("should log info message", () => {
      const logger = new LoggerConfig();
      expect(() => {
        logger.logInfo("测试信息");
      }).not.toThrow();
    });
  });
});