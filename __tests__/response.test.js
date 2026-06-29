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
    it("should return not found response with code 404", () => {
      const message = "资源不存在";
      response.notFound(message);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        code: 404,
        message: message,
        data: null
      });
    });
  });
});