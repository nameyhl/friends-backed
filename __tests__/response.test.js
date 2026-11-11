import { jest } from "@jest/globals";
import Response from "../configs/response.js";

describe("Response", () => {
  let res;
  let response;

  beforeEach(() => {
    res = {
      json: jest.fn(),
      status: jest.fn().mockReturnThis()
    };
    response = new Response(res);
  });

  describe("success", () => {
    it("should return success response with code 200", () => {
      const data = { message: "成功", data: "test" };
      response.success(data);

      expect(res.json).toHaveBeenCalledWith({
        code: 200,
        message: "成功",
        data
      });
    });
  });

  describe("error", () => {
    it("should return error response with code 500 and custom message", () => {
      const message = "自定义错误";
      response.error(message);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        code: 500,
        message: message,
        data: null
      });
    });

    it("should return error response with default message", () => {
      response.error();

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        code: 500,
        message: "服务器错误",
        data: null
      });
    });
  });

  describe("unauthorized", () => {
    it("should return unauthorized response with code 401", () => {
      const message = "未登录";
      response.unauthorized(message);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({
        code: 401,
        message: message,
        data: null
      });
    });
  });

  describe("notFound", () => {
    it("should return not found response with HTTP 404 and code 40400", () => {
      const message = "资源不存在";
      response.notFound(message);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        code: 40400,
        message: message,
        data: null
      });
    });
  });

  describe("fail", () => {
    it("should return HTTP 403 with code 40300 for non-member", () => {
      response.fail(40300);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({
        code: 40300,
        message: "无权访问当前圈子",
        data: null
      });
    });

    it("should return HTTP 400 with code 40001 when x-circle-id is missing", () => {
      response.fail(40001);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({
        code: 40001,
        message: "请求头中缺少 x-circle-id",
        data: null
      });
    });

    it("should return HTTP 404 with code 40401 for absent circle", () => {
      response.fail(40401, "圈子不存在");

      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith({
        code: 40401,
        message: "圈子不存在",
        data: null
      });
    });

    it("should return HTTP 503 with code 50001 when amap is unavailable", () => {
      response.fail(50001);

      expect(res.status).toHaveBeenCalledWith(503);
      expect(res.json).toHaveBeenCalledWith({
        code: 50001,
        message: "地图服务暂时不可用",
        data: null
      });
    });

    it("should append requestId when provided by reqId middleware", () => {
      res.locals = { requestId: "req-123" };
      response.fail(40300, "无权访问当前圈子", { circleId: "c1" });

      expect(res.json).toHaveBeenCalledWith({
        code: 40300,
        message: "无权访问当前圈子",
        data: { circleId: "c1" },
        requestId: "req-123"
      });
    });
  });
});