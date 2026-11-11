import { jest } from "@jest/globals";
import CircleMapService from "../services/circleMap.service.js";

const createService = () => {
  const service = new CircleMapService();
  service.circleMapModel.transaction = async callback => callback({});
  service.notificationService.write = jest.fn().mockResolvedValue({});
  return service;
};

describe("CircleMapService.getCircleMapPoints", () => {
  test("合并照片/评论/想去计数与 reacted", async () => {
    const service = createService();
    service.circleMapModel.getCircleMapPointsByCircleId = async () => [
      { id: "p1", city: "杭州市" },
      { id: "p2", city: "杭州市" },
    ];
    service.circleMapModel.getInteractionCounts = async () => ({
      photos: [{ circleMapId: "p1", c: "2" }],
      comments: [{ circleMapId: "p1", c: "1" }],
      wants: [{ circleMapId: "p1", c: "3" }],
      reactedMapIds: ["p1"],
    });

    const result = await service.getCircleMapPoints("c1", "u1");

    expect(result[0]).toEqual({
      id: "p1",
      city: "杭州市",
      photoCount: 2,
      commentCount: 1,
      wantCount: 3,
      reacted: 1,
    });
    expect(result[1]).toEqual({
      id: "p2",
      city: "杭州市",
      photoCount: 0,
      commentCount: 0,
      wantCount: 0,
      reacted: 0,
    });
  });
});

describe("CircleMapService.getComments", () => {
  test("输出本人/可删除标记与分页游标", async () => {
    const service = createService();
    service.circleMapModel.findPointForInteraction = async () => ({ id: "p1" });
    service.circleMapModel.listComments = async ({ size }) => {
      expect(size).toBe(3);
      return [
        {
          id: "c3",
          circleMapId: "p1",
          userId: "u1",
          userName: "我",
          userAvatar: "",
          content: "a",
          createdAt: new Date("2026-08-20T07:02:11.000Z"),
        },
        {
          id: "c2",
          circleMapId: "p1",
          userId: "u2",
          userName: "小海",
          userAvatar: "",
          content: "b",
          createdAt: new Date("2026-08-20T07:02:10.000Z"),
        },
        {
          id: "c1",
          circleMapId: "p1",
          userId: "u2",
          userName: "小海",
          userAvatar: "",
          content: "c",
          createdAt: new Date("2026-08-20T07:02:09.000Z"),
        },
      ];
    };

    const result = await service.getComments({
      mapId: "p1",
      circleId: "c1",
      userId: "u1",
      role: "member",
      size: 2,
    });

    expect(result.list).toHaveLength(2);
    expect(result.hasMore).toBe(true);
    expect(result.nextCursor).toBeTruthy();
    expect(result.list[0].isMine).toBe(1);
    expect(result.list[0].canDelete).toBe(1);
    expect(result.list[1].isMine).toBe(0);
    expect(result.list[1].canDelete).toBe(0);
  });

  test("点位不属于当前圈子时抛 40402", async () => {
    const service = createService();
    service.circleMapModel.findPointForInteraction = async () => null;

    await expect(
      service.getComments({ mapId: "p9", circleId: "c1", userId: "u1" })
    ).rejects.toMatchObject({ bizCode: 40402 });
  });
});

describe("CircleMapService.addComment", () => {
  test("空评论抛 40000", async () => {
    const service = createService();
    await expect(
      service.addComment({ mapId: "p1", circleId: "c1", userId: "u1", content: "  " })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });

  test("超过 200 字抛 40003", async () => {
    const service = createService();
    await expect(
      service.addComment({
        mapId: "p1",
        circleId: "c1",
        userId: "u1",
        content: "字".repeat(201),
      })
    ).rejects.toMatchObject({ bizCode: 40003 });
  });

  test("评论他人点位时同事务写消息", async () => {
    const service = createService();
    service.circleMapModel.findPointForInteraction = async () => ({
      id: "p1",
      creator: "u2",
    });
    service.circleMapModel.findUserBrief = async () => ({ id: "u1", name: "小海" });
    const createComment = jest.fn().mockResolvedValue({ affectedRows: 1 });
    service.circleMapModel.createComment = createComment;
    service.circleMapModel.countComments = async () => 1;

    const result = await service.addComment({
      mapId: "p1",
      circleId: "c1",
      userId: "u1",
      content: "想去看看",
    });

    expect(createComment).toHaveBeenCalledTimes(1);
    expect(service.notificationService.write).toHaveBeenCalledTimes(1);
    const payload = service.notificationService.write.mock.calls[0][0];
    expect(payload).toMatchObject({
      circleId: "c1",
      userId: "u2",
      actorId: "u1",
      type: "comment",
      targetType: "circleMap",
      targetId: "p1",
    });
    expect(result.commentCount).toBe(1);
    expect(result.comment.isMine).toBe(1);
  });

  test("评论自己的点位不写消息", async () => {
    const service = createService();
    service.circleMapModel.findPointForInteraction = async () => ({
      id: "p1",
      creator: "u1",
    });
    service.circleMapModel.findUserBrief = async () => ({ id: "u1", name: "我" });
    service.circleMapModel.createComment = async () => ({ affectedRows: 1 });
    service.circleMapModel.countComments = async () => 0;

    await service.addComment({
      mapId: "p1",
      circleId: "c1",
      userId: "u1",
      content: "打卡",
    });

    expect(service.notificationService.write).not.toHaveBeenCalled();
  });
});

describe("CircleMapService.deleteComment", () => {
  test("非作者且非圈主时抛 40302", async () => {
    const service = createService();
    service.circleMapModel.findCommentById = async () => ({
      id: "cm1",
      circleId: "c1",
      circleMapId: "p1",
      userId: "u3",
    });

    await expect(
      service.deleteComment({
        commentId: "cm1",
        circleId: "c1",
        userId: "u1",
        role: "member",
      })
    ).rejects.toMatchObject({ bizCode: 40302 });
  });

  test("圈主可删除他人评论并返回剩余数", async () => {
    const service = createService();
    service.circleMapModel.findCommentById = async () => ({
      id: "cm1",
      circleId: "c1",
      circleMapId: "p1",
      userId: "u3",
    });
    service.circleMapModel.softDeleteComment = async () => 1;
    service.circleMapModel.countComments = async () => 0;

    const result = await service.deleteComment({
      commentId: "cm1",
      circleId: "c1",
      userId: "u1",
      role: "owner",
    });

    expect(result).toEqual({ commentCount: 0 });
  });

  test("跨圈评论按不存在处理", async () => {
    const service = createService();
    service.circleMapModel.findCommentById = async () => ({
      id: "cm1",
      circleId: "c2",
      circleMapId: "p1",
      userId: "u1",
    });

    await expect(
      service.deleteComment({
        commentId: "cm1",
        circleId: "c1",
        userId: "u1",
        role: "owner",
      })
    ).rejects.toMatchObject({ bizCode: 40400 });
  });
});

describe("CircleMapService.toggleReaction", () => {
  test("首次想去时插入并写 24h 去重消息", async () => {
    const service = createService();
    service.circleMapModel.findPointForInteraction = async () => ({
      id: "p1",
      creator: "u2",
      formatted_address: "浙江省杭州市西湖区",
    });
    service.circleMapModel.findUserBrief = async () => ({ id: "u1", name: "小海" });
    service.circleMapModel.findReactionForUpdate = async () => null;
    const insertReaction = jest.fn().mockResolvedValue({});
    service.circleMapModel.insertReaction = insertReaction;
    service.circleMapModel.countActiveReactions = async () => 1;

    const result = await service.toggleReaction({
      mapId: "p1",
      circleId: "c1",
      userId: "u1",
      type: "want",
    });

    expect(insertReaction).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ reacted: 1, count: 1 });
    const payload = service.notificationService.write.mock.calls[0][0];
    expect(payload.type).toBe("want");
    expect(payload.dedupeKey).toContain("want:c1:u2:u1:circleMap:p1:");
  });

  test("已想去再点时取消，不写消息", async () => {
    const service = createService();
    service.circleMapModel.findPointForInteraction = async () => ({
      id: "p1",
      creator: "u2",
    });
    service.circleMapModel.findUserBrief = async () => ({ id: "u1", name: "小海" });
    service.circleMapModel.findReactionForUpdate = async () => ({
      id: "r1",
      isDelete: 0,
    });
    const setDeleted = jest.fn().mockResolvedValue({});
    service.circleMapModel.setReactionDeleted = setDeleted;
    service.circleMapModel.countActiveReactions = async () => 0;

    const result = await service.toggleReaction({
      mapId: "p1",
      circleId: "c1",
      userId: "u1",
      type: "want",
    });

    expect(setDeleted).toHaveBeenCalledWith({ id: "r1", isDelete: 1 }, {});
    expect(result).toEqual({ reacted: 0, count: 0 });
    expect(service.notificationService.write).not.toHaveBeenCalled();
  });

  test("取消后再次想去时复用原行恢复", async () => {
    const service = createService();
    service.circleMapModel.findPointForInteraction = async () => ({
      id: "p1",
      creator: "u1",
    });
    service.circleMapModel.findUserBrief = async () => ({ id: "u1", name: "小海" });
    service.circleMapModel.findReactionForUpdate = async () => ({
      id: "r1",
      isDelete: 1,
    });
    const setDeleted = jest.fn().mockResolvedValue({});
    service.circleMapModel.setReactionDeleted = setDeleted;
    service.circleMapModel.countActiveReactions = async () => 1;

    const result = await service.toggleReaction({
      mapId: "p1",
      circleId: "c1",
      userId: "u1",
      type: "want",
    });

    expect(setDeleted).toHaveBeenCalledWith({ id: "r1", isDelete: 0 }, {});
    expect(result).toEqual({ reacted: 1, count: 1 });
  });

  test("非法反应类型抛 40000", async () => {
    const service = createService();
    await expect(
      service.toggleReaction({
        mapId: "p1",
        circleId: "c1",
        userId: "u1",
        type: "superlike",
      })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });
});
