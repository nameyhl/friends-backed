import { randomUUID } from "crypto";

/**
 * 请求级追踪 ID：优先复用上游（nginx / 网关）传入的 x-request-id
 * 挂到 req.id 与 res.locals.requestId，并回写响应头，便于日志串联。
 */
export default function reqIdMiddleware(req, res, next) {
  const incoming = req.headers["x-request-id"];
  const requestId =
    typeof incoming === "string" && incoming.trim() ? incoming.trim() : randomUUID();
  req.id = requestId;
  res.locals.requestId = requestId;
  res.setHeader("x-request-id", requestId);
  next();
}
