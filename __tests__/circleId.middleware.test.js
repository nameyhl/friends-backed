import { jest } from "@jest/globals";

const getOne = jest.fn();

jest.unstable_mockModule("../configs/db.config.js", () => ({
  default: { getOne },
}));

const createRes = () => {
  const res = {};
  res.locals = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

const createNext = () => jest.fn();

describe("CircleIdMiddleware.require", () => {
  let Middleware;
  let middleware;

  beforeAll(async () => {
    ({ default: Middleware } = await import("../middlewares/circleId.middleware.js"));
  });

  beforeEach(() => {
    getOne.mockReset();
    middleware = new Middleware();
    delete process.env.CIRCLE_GUARD;
  });

  afterEach(() => {
    delete process.env.CIRCLE_GUARD;
  });

  test("缺少 x-circle-id 返回 HTTP 400 + 40001", async () => {
    const req = { headers: {}, user: { id: "u1" } };
    const res = createRes();

    await middleware.require(req, res, createNext());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json.mock.calls[0][0]).toMatchObject({ code: 40001 });
    expect(getOne).not.toHaveBeenCalled();
  });

  test("未登录返回 HTTP 401 + 401", async () => {
    const req = { headers: { "x-circle-id": "c1" } };
    const res = createRes();

    await middleware.require(req, res, createNext());

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json.mock.calls[0][0]).toMatchObject({ code: 401 });
  });

  test("圈子不存在返回 HTTP 404 + 40401", async () => {
    getOne.mockResolvedValueOnce(null);
    const req = { headers: { "x-circle-id": "c1" }, user: { id: "u1" } };
    const res = createRes();
    const next = createNext();

    await middleware.require(req, res, next);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json.mock.calls[0][0]).toMatchObject({ code: 40401 });
    expect(next).not.toHaveBeenCalled();
  });

  test("非圈子成员返回 HTTP 403 + 40300", async () => {
    getOne
      .mockResolvedValueOnce({ id: "c1", creator: "owner" })
      .mockResolvedValueOnce(null);
    const req = { headers: { "x-circle-id": "c1" }, user: { id: "u1" } };
    const res = createRes();
    const next = createNext();

    await middleware.require(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json.mock.calls[0][0]).toMatchObject({ code: 40300 });
    expect(next).not.toHaveBeenCalled();
  });

  test("圈主优先按 circle.creator 放行", async () => {
    getOne.mockResolvedValueOnce({ id: "c1", creator: "u1" });
    const req = { headers: { "x-circle-id": "c1" }, user: { id: "u1" } };
    const next = createNext();

    await middleware.require(req, createRes(), next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.circleId).toBe("c1");
    expect(getOne).toHaveBeenCalledTimes(1);
  });

  test("有效成员放行", async () => {
    getOne
      .mockResolvedValueOnce({ id: "c1", creator: "owner" })
      .mockResolvedValueOnce({ id: "uc1" });
    const req = { headers: { "x-circle-id": "c1" }, user: { id: "u1" } };
    const next = createNext();

    await middleware.require(req, createRes(), next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.circleId).toBe("c1");
  });

  test("CIRCLE_GUARD=warn 时非成员告警放行", async () => {
    process.env.CIRCLE_GUARD = "warn";
    getOne
      .mockResolvedValueOnce({ id: "c1", creator: "owner" })
      .mockResolvedValueOnce(null);
    const req = { headers: { "x-circle-id": "c1" }, user: { id: "u1" } };
    const next = createNext();

    await middleware.require(req, createRes(), next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.circleId).toBe("c1");
  });

  test("CIRCLE_GUARD=off 时不查库直接放行", async () => {
    process.env.CIRCLE_GUARD = "off";
    const req = { headers: { "x-circle-id": "c1" }, user: { id: "u1" } };
    const next = createNext();

    await middleware.require(req, createRes(), next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.circleId).toBe("c1");
    expect(getOne).not.toHaveBeenCalled();
  });
});
