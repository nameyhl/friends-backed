import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
import { BIZ } from "../configs/bizCode.js";
import { isBizError } from "../configs/errors.js";

const logger = new LoggerConfig();

/**
 * MySQL 错误码 → 业务码
 * 见方案 7.3：补 DB 约束前必须先做这层映射，否则约束冲突全部退化为 500。
 */
const MYSQL_BIZ = {
  1062: { bizCode: BIZ.DUPLICATE, message: "请勿重复提交" },
  1406: { bizCode: BIZ.CONTENT_TOO_LONG, message: "内容超长" },
  1451: { bizCode: BIZ.CIRCLE_NOT_MEMBER, message: "操作被拒绝：存在关联数据" },
  1452: { bizCode: BIZ.NOT_FOUND, message: "关联资源不存在" },
  3819: { bizCode: BIZ.VALIDATION, message: "参数不满足数据约束" }
};

/**
 * 404 兜底：未命中任何路由/控制器
 */
export function notFoundHandler(req, res) {
  return new Response(res).fail(
    BIZ.NOT_FOUND,
    `接口不存在: ${req.method} ${req.originalUrl}`
  );
}

/**
 * 全局异常兜底：BizError → 对应业务码；MySQL 约束错误 → 映射业务码；其余 → 50000
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const requestId = req.id ? `[${req.id}] ` : "";

  if (isBizError(err)) {
    logger.logWarn(`${requestId}业务异常 ${err.bizCode}: ${err.message}`);
    return new Response(res).fail(err.bizCode, err.message, err.data);
  }

  const mapped = MYSQL_BIZ[err?.errno];
  if (mapped) {
    logger.logError(`${requestId}数据库约束错误 ${err.errno}: ${err.message}`);
    return new Response(res).fail(mapped.bizCode, mapped.message);
  }

  logger.logError(`${requestId}未捕获异常: ${err?.stack || err}`);
  return new Response(res).fail(BIZ.UNKNOWN, "服务器错误");
}

export default errorHandler;
