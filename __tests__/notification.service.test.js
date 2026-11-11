import { jest } from "@jest/globals";
import NotificationService, { dedupeKeyFor } from "../services/notification.service.js";

describe("NotificationService.write", () => {
  let service;

  beforeEach(() => {
    service = new NotificationService();
  });

  test("缺少接收人时抛 40000", async () => {
    await expect(
      service.write({ circleId: "c1", type: "system", title: "hi" })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });

  test("类型非法时抛 40000", async () => {
    await expect(
      service.write({
        circleId: "c1",
        userId: "u1",
        type: "unknown",
        title: "hi",
      })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });

  test("写入成功时补全 id 与默认 targetType", async () => {
    let inserted = null;
    service.notificationModel.insert = async data => {
      inserted = data;
      return { affectedRows: 1 };
    };

    await service.write({
      circleId: "c1",
      userId: "u1",
      actorId: "u2",
      type: "comment",
      title: "评论了你的地点",
      content: "好看",
      targetId: "p1",
    });

    expect(inserted.id).toHaveLength(19);
    expect(inserted.targetType).toBe("none");
    expect(inserted.dedupeKey).toBeNull();
  });

  test("唯一键冲突时静默返回 null", async () => {
    service.notificationModel.insert = async () => {
      const error = new Error("Duplicate entry");
      error.errno = 1062;
      throw error;
    };

    await expect(
      service.write({
        circleId: "c1",
        userId: "u1",
        type: "want",
        title: "想去",
        dedupeKey: "want:1",
      })
    ).resolves.toBeNull();
  });

  test("NOTIFY_FAIL_SOFT=false 时写入失败向上抛错", async () => {
    const original = process.env.NOTIFY_FAIL_SOFT;
    process.env.NOTIFY_FAIL_SOFT = "false";
    service.notificationModel.insert = async () => {
      throw new Error("db down");
    };

    await expect(
      service.write({ circleId: "c1", userId: "u1", type: "system", title: "x" })
    ).rejects.toThrow("db down");

    process.env.NOTIFY_FAIL_SOFT = original;
  });
});

describe("NotificationService.list", () => {
  let service;

  beforeEach(() => {
    service = new NotificationService();
  });

  test("分页多取一条并输出 nextCursor", async () => {
    service.notificationModel.listByUser = async ({ size }) => {
      expect(size).toBe(3);
      return [
        {
          id: "n3",
          circleId: "c1",
          type: "comment",
          title: "t3",
          content: "",
          actorId: "u2",
          actorName: "小海",
          actorAvatar: "a.png",
          targetType: "circleMap",
          targetId: "p1",
          isRead: 0,
          readAt: null,
          createdAt: new Date("2026-08-20T07:02:11.000Z"),
        },
        {
          id: "n2",
          circleId: "c1",
          type: "comment",
          title: "t2",
          content: "",
          actorId: "u2",
          actorName: "小海",
          actorAvatar: "a.png",
          targetType: "circleMap",
          targetId: "p1",
          isRead: 1,
          readAt: new Date("2026-08-20T07:02:11.000Z"),
          createdAt: new Date("2026-08-20T07:02:10.000Z"),
        },
        {
          id: "n1",
          circleId: "c1",
          type: "want",
          title: "t1",
          content: "",
          actorId: null,
          actorName: null,
          actorAvatar: null,
          targetType: "none",
          targetId: "",
          isRead: 0,
          readAt: null,
          createdAt: new Date("2026-08-20T07:02:09.000Z"),
        },
      ];
    };

    const result = await service.list({
      userId: "u1",
      circleId: "c1",
      size: 2,
    });

    expect(result.list).toHaveLength(2);
    expect(result.hasMore).toBe(true);
    expect(result.nextCursor).toBeTruthy();
    expect(result.list[1].isRead).toBe(1);
    expect(result.list[1].createdAt).toBe("2026-08-20 15:02:10");
  });

  test("非法游标抛 40004", async () => {
    await expect(
      service.list({ userId: "u1", circleId: "c1", cursor: "%%%" })
    ).rejects.toMatchObject({ bizCode: 40004 });
  });
});

describe("NotificationService.read", () => {
  let service;

  beforeEach(() => {
    service = new NotificationService();
  });

  test("消息不存在时抛 40400", async () => {
    service.notificationModel.findOwned = async () => null;

    await expect(
      service.read({ id: "n1", userId: "u1", circleId: "c1" })
    ).rejects.toMatchObject({ bizCode: 40400 });
  });

  test("未读消息标记已读并返回剩余未读数", async () => {
    service.notificationModel.findOwned = async () => ({ id: "n1", isRead: 0 });
    const markRead = jest.fn().mockResolvedValue(1);
    service.notificationModel.markRead = markRead;
    service.notificationModel.countUnread = async () => 2;

    const result = await service.read({ id: "n1", userId: "u1", circleId: "c1" });

    expect(markRead).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ count: 2 });
  });

  test("已读消息重复标记不再更新", async () => {
    service.notificationModel.findOwned = async () => ({ id: "n1", isRead: 1 });
    const markRead = jest.fn();
    service.notificationModel.markRead = markRead;
    service.notificationModel.countUnread = async () => 0;

    await service.read({ id: "n1", userId: "u1", circleId: "c1" });

    expect(markRead).not.toHaveBeenCalled();
  });
});

describe("NotificationService.readAll / unreadSummary / unreadCount", () => {
  let service;

  beforeEach(() => {
    service = new NotificationService();
  });

  test("全部已读返回更新数与剩余未读", async () => {
    service.notificationModel.markAllRead = async () => 5;
    service.notificationModel.countUnread = async () => 0;

    const result = await service.readAll({ userId: "u1", circleId: "c1" });

    expect(result).toEqual({ count: 0, updated: 5 });
  });

  test("跨圈汇总直接返回数组", async () => {
    service.notificationModel.unreadSummary = async () => [
      { circleId: "c1", unread: 3 },
      { circleId: "c2", unread: 0 },
    ];

    const result = await service.unreadSummary("u1");

    expect(result).toEqual([
      { circleId: "c1", unread: 3 },
      { circleId: "c2", unread: 0 },
    ]);
  });

  test("未读数补齐 6 个类型并支持按类型过滤", async () => {
    service.notificationModel.countUnreadByType = async () => [
      { type: "comment", total: 2 },
      { type: "want", total: 1 },
    ];

    const all = await service.unreadCount({ userId: "u1", circleId: "c1" });
    expect(all.count).toBe(3);
    expect(Object.keys(all.byType)).toHaveLength(6);
    expect(all.byType.activity_invite).toBe(0);

    const one = await service.unreadCount({
      userId: "u1",
      circleId: "c1",
      type: "comment",
    });
    expect(one.count).toBe(2);
  });
});

describe("dedupeKeyFor", () => {
  test("同一时间窗内生成相同键", () => {
    const payload = {
      type: "want",
      circleId: "c1",
      userId: "u1",
      actorId: "u2",
      targetType: "circleMap",
      targetId: "p1",
    };
    expect(dedupeKeyFor(payload, 1440)).toBe(dedupeKeyFor(payload, 1440));
    expect(dedupeKeyFor(payload, 1440)).toContain("want:c1:u1:u2:circleMap:p1:");
  });
});
