import { jest } from "@jest/globals";
import ActivityService from "../services/activity.service.js";

describe("活动邀请人圈子过滤（M6）", () => {
  test("剔除不属于本圈的 userId", async () => {
    const service = new ActivityService();
    service.BindUserDao.getCircleUserList = jest
      .fn()
      .mockResolvedValue([{ userId: "u1" }, { userId: "u2" }]);

    const kept = await service.filterCircleMembers("c1", ["u1", "u9"]);
    expect(kept).toEqual(["u1"]);
  });

  test("全部合法时原样返回", async () => {
    const service = new ActivityService();
    service.BindUserDao.getCircleUserList = jest
      .fn()
      .mockResolvedValue([{ userId: "u1" }, { userId: "u2" }]);

    const kept = await service.filterCircleMembers("c1", ["u1", "u2"]);
    expect(kept).toEqual(["u1", "u2"]);
  });

  test("空列表不查询数据库", async () => {
    const service = new ActivityService();
    service.BindUserDao.getCircleUserList = jest.fn();

    const kept = await service.filterCircleMembers("c1", []);
    expect(kept).toEqual([]);
    expect(service.BindUserDao.getCircleUserList).not.toHaveBeenCalled();
  });

  test("查询失败时降级为原样返回，不阻断创建", async () => {
    const service = new ActivityService();
    service.BindUserDao.getCircleUserList = jest
      .fn()
      .mockRejectedValue(new Error("db down"));

    const kept = await service.filterCircleMembers("c1", ["u1", "u9"]);
    expect(kept).toEqual(["u1", "u9"]);
  });

  test("去重前的空字符串被过滤", async () => {
    const service = new ActivityService();
    service.BindUserDao.getCircleUserList = jest
      .fn()
      .mockResolvedValue([{ userId: "u1" }]);

    const kept = await service.filterCircleMembers("c1", ["u1", "", null]);
    expect(kept).toEqual(["u1"]);
  });
});
