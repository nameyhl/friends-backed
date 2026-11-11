import { jest } from "@jest/globals";
import CircleService from "../services/circle.service.js";
import BindUserService from "../services/bindUser.service.js";

function makeCircleService() {
  const service = new CircleService();
  service.circleModel.getCircleRole = jest.fn();
  service.circleAnnouncementDao.transaction = async callback => callback({});
  service.circleAnnouncementDao.listByCircle = jest.fn().mockResolvedValue([]);
  service.circleAnnouncementDao.lockActiveByCircle = jest
    .fn()
    .mockResolvedValue([]);
  service.circleAnnouncementDao.createAnnouncement = jest.fn();
  service.circleAnnouncementDao.findAnnouncement = jest
    .fn()
    .mockResolvedValue({ id: "an1" });
  service.circleAnnouncementDao.unpinOthers = jest.fn();
  service.circleAnnouncementDao.setPinned = jest.fn();
  service.circleAnnouncementDao.softDelete = jest.fn().mockResolvedValue(1);
  return service;
}

describe("CircleService 公告（D7-1）", () => {
  test("非圈子成员查看公告抛 40300", async () => {
    const service = makeCircleService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValue({ circleId: "c1", role: null, isMember: false });

    await expect(
      service.getAnnouncementList({ circleId: "c1", userId: "u9" })
    ).rejects.toMatchObject({ bizCode: 40300 });
  });

  test("成员只读：canManage=false 且看不到其他圈公告", async () => {
    const service = makeCircleService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValue({ circleId: "c1", role: "member", isMember: true });
    service.circleAnnouncementDao.listByCircle = jest.fn().mockResolvedValue([
      {
        id: "an1",
        circleId: "c1",
        creatorId: "u1",
        creatorName: "阿甘",
        content: "周六爬山",
        pinned: 1,
        createdAt: "2026-11-10 09:00:00",
        updatedAt: "2026-11-10 09:00:00"
      }
    ]);

    const result = await service.getAnnouncementList({
      circleId: "c1",
      userId: "u2"
    });

    expect(result.myRole).toBe("member");
    expect(result.canManage).toBe(false);
    expect(result.list).toHaveLength(1);
    expect(service.circleAnnouncementDao.listByCircle).toHaveBeenCalledWith("c1");
  });

  test("普通成员发布公告抛 40301", async () => {
    const service = makeCircleService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValue({ circleId: "c1", role: "member", isMember: true });

    await expect(
      service.createAnnouncement({
        circleId: "c1",
        userId: "u2",
        content: "hello"
      })
    ).rejects.toMatchObject({ bizCode: 40301 });
  });

  test("空内容抛 40000", async () => {
    const service = makeCircleService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValue({ circleId: "c1", role: "admin", isMember: true });

    await expect(
      service.createAnnouncement({
        circleId: "c1",
        userId: "u1",
        content: "   "
      })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });

  test("第 4 条公告抛 40900", async () => {
    const service = makeCircleService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValue({ circleId: "c1", role: "owner", isMember: true });
    service.circleAnnouncementDao.lockActiveByCircle = jest
      .fn()
      .mockResolvedValue([{ id: "1" }, { id: "2" }, { id: "3" }]);

    await expect(
      service.createAnnouncement({
        circleId: "c1",
        userId: "u1",
        content: "第4条"
      })
    ).rejects.toMatchObject({ bizCode: 40900 });
    expect(service.circleAnnouncementDao.createAnnouncement).not.toHaveBeenCalled();
  });

  test("置顶发布时先取消其他置顶，且最多 3 条内可发布", async () => {
    const service = makeCircleService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValue({ circleId: "c1", role: "admin", isMember: true });
    service.circleAnnouncementDao.lockActiveByCircle = jest
      .fn()
      .mockResolvedValue([{ id: "1" }]);

    await service.createAnnouncement({
      circleId: "c1",
      userId: "u2",
      content: "置顶公告",
      pinned: 1
    });

    expect(service.circleAnnouncementDao.unpinOthers).toHaveBeenCalledTimes(1);
    expect(
      service.circleAnnouncementDao.createAnnouncement.mock.calls[0][0]
    ).toMatchObject({ content: "置顶公告", pinned: 1 });
  });

  test("删除不存在的公告抛 40400", async () => {
    const service = makeCircleService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValue({ circleId: "c1", role: "owner", isMember: true });
    service.circleAnnouncementDao.softDelete = jest.fn().mockResolvedValue(0);

    await expect(
      service.deleteAnnouncement({ id: "an9", circleId: "c1", userId: "u1" })
    ).rejects.toMatchObject({ bizCode: 40400 });
  });

  test("置顶切换仅影响同圈其他公告", async () => {
    const service = makeCircleService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValue({ circleId: "c1", role: "owner", isMember: true });
    service.circleAnnouncementDao.findAnnouncement = jest
      .fn()
      .mockResolvedValue({ id: "an1" });

    await service.pinAnnouncement({
      id: "an1",
      circleId: "c1",
      userId: "u1",
      pinned: 1
    });

    expect(service.circleAnnouncementDao.unpinOthers).toHaveBeenCalledWith(
      "c1",
      "an1",
      {}
    );
    expect(service.circleAnnouncementDao.setPinned).toHaveBeenCalledWith(
      "an1",
      "c1",
      1,
      {}
    );
  });
});

function makeBindUserService() {
  const service = new BindUserService();
  service.circleModel.getCircleRole = jest.fn();
  service.bindUserDao.getMember = jest.fn();
  service.bindUserDao.updateRole = jest.fn();
  return service;
}

describe("BindUserService.updateRole（D7-2）", () => {
  test("缺少 circleId 抛 40001", async () => {
    const service = makeBindUserService();
    await expect(
      service.updateRole({ circleId: "", operatorId: "u1", userId: "u2", role: "admin" })
    ).rejects.toMatchObject({ bizCode: 40001 });
  });

  test("非法角色抛 40000", async () => {
    const service = makeBindUserService();
    await expect(
      service.updateRole({
        circleId: "c1",
        operatorId: "u1",
        userId: "u2",
        role: "owner"
      })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });

  test("非圈主操作抛 40301", async () => {
    const service = makeBindUserService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValue({ circleId: "c1", role: "admin", isMember: true });

    await expect(
      service.updateRole({
        circleId: "c1",
        operatorId: "u2",
        userId: "u3",
        role: "member"
      })
    ).rejects.toMatchObject({ bizCode: 40301 });
  });

  test("圈主可降级管理员，角色即时写库", async () => {
    const service = makeBindUserService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValueOnce({ circleId: "c1", role: "owner", isMember: true })
      .mockResolvedValueOnce({ circleId: "c1", role: "admin", isMember: true });
    service.bindUserDao.getMember = jest.fn().mockResolvedValue({ id: "uc1" });
    service.bindUserDao.updateRole = jest.fn().mockResolvedValue({ affectedRows: 1 });

    const result = await service.updateRole({
      circleId: "c1",
      operatorId: "u1",
      userId: "u2",
      role: "member"
    });

    expect(result).toEqual({ circleId: "c1", userId: "u2", role: "member" });
    expect(service.bindUserDao.updateRole).toHaveBeenCalledWith(
      "c1",
      "u2",
      "member"
    );
  });

  test("目标用户不在圈子抛 40400", async () => {
    const service = makeBindUserService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValueOnce({ circleId: "c1", role: "owner", isMember: true })
      .mockResolvedValueOnce({ circleId: "c1", role: null, isMember: false });

    await expect(
      service.updateRole({
        circleId: "c1",
        operatorId: "u1",
        userId: "u9",
        role: "member"
      })
    ).rejects.toMatchObject({ bizCode: 40400 });
  });

  test("圈主角色不可变更", async () => {
    const service = makeBindUserService();
    service.circleModel.getCircleRole = jest
      .fn()
      .mockResolvedValueOnce({ circleId: "c1", role: "owner", isMember: true })
      .mockResolvedValueOnce({ circleId: "c1", role: "owner", isMember: true });

    await expect(
      service.updateRole({
        circleId: "c1",
        operatorId: "u1",
        userId: "u2",
        role: "member"
      })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });
});
