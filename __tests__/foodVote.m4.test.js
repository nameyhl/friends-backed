import { jest } from "@jest/globals";
import FoodVoteService from "../services/foodVote.service.js";

function makeService() {
  const service = new FoodVoteService();
  service.foodVoteDao.transaction = async callback => callback({});
  service.foodVoteDao.createVote = jest.fn();
  service.foodVoteDao.findVote = jest.fn();
  service.foodVoteDao.closeVote = jest.fn();
  service.foodVoteDao.listExpiredVoteIds = jest.fn().mockResolvedValue([]);
  service.foodVoteDao.listVotes = jest.fn().mockResolvedValue([]);
  service.foodVoteDao.countVotes = jest.fn().mockResolvedValue(0);
  service.foodVoteOptionDao.createOption = jest.fn();
  service.foodVoteOptionDao.listStoresInCircle = jest.fn().mockResolvedValue([]);
  service.foodVoteOptionDao.listByVoteId = jest.fn().mockResolvedValue([]);
  service.foodVoteOptionDao.findOption = jest.fn();
  service.foodVoteRecordDao.upsertRecord = jest.fn();
  service.foodVoteRecordDao.findMyRecord = jest.fn().mockResolvedValue(null);
  service.foodVoteRecordDao.countByOption = jest.fn().mockResolvedValue([]);
  service.foodVoteRecordDao.countByVoteIds = jest.fn().mockResolvedValue([]);
  service.foodVoteRecordDao.listMyRecords = jest.fn().mockResolvedValue([]);
  service.lightStoreDao.markCollected = jest.fn().mockResolvedValue(1);
  return service;
}

const openVote = {
  id: "v1",
  circleId: "c1",
  creatorId: "u1",
  title: "今天吃什么",
  status: "open",
  deadline: "2099-01-01 00:00:00",
  circleMapId: "m1"
};

describe("FoodVoteService.createVote（D4-1）", () => {
  test("选项少于 2 个抛 40000", async () => {
    const service = makeService();
    await expect(
      service.createVote({
        circleId: "c1",
        creatorId: "u1",
        optionIds: ["s1"],
        deadlineHours: 24
      })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });

  test("选项超过 6 个抛 40000", async () => {
    const service = makeService();
    await expect(
      service.createVote({
        circleId: "c1",
        creatorId: "u1",
        optionIds: ["1", "2", "3", "4", "5", "6", "7"],
        deadlineHours: 24
      })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });

  test("截止时间越界抛 40000", async () => {
    const service = makeService();
    await expect(
      service.createVote({
        circleId: "c1",
        creatorId: "u1",
        optionIds: ["s1", "s2"],
        deadlineHours: 169
      })
    ).rejects.toMatchObject({ bizCode: 40000 });
  });

  test("店铺不属于当前圈子抛 40400", async () => {
    const service = makeService();
    service.foodVoteOptionDao.listStoresInCircle = jest
      .fn()
      .mockResolvedValue([{ id: "s1", name: "店1", address: "A", circleMapId: "m1" }]);

    await expect(
      service.createVote({
        circleId: "c1",
        creatorId: "u1",
        optionIds: ["s1", "s2"],
        deadlineHours: 24
      })
    ).rejects.toMatchObject({ bizCode: 40400 });
  });

  test("成功写入投票与选项并返回详情", async () => {
    const service = makeService();
    service.foodVoteOptionDao.listStoresInCircle = jest.fn().mockResolvedValue([
      { id: "s1", name: "店1", address: "A", circleMapId: "m1" },
      { id: "s2", name: "店2", address: "B", circleMapId: "m1" }
    ]);
    service.getVoteDetail = jest.fn().mockResolvedValue({ id: "v1" });

    const result = await service.createVote({
      circleId: "c1",
      creatorId: "u1",
      title: "  今晚吃啥  ",
      optionIds: ["s1", "s2"],
      deadlineHours: 2
    });

    expect(result).toEqual({ id: "v1" });
    const votePayload = service.foodVoteDao.createVote.mock.calls[0][0];
    expect(votePayload.title).toBe("今晚吃啥");
    expect(votePayload.circleMapId).toBe("m1");
    expect(votePayload.status).toBe("open");
    expect(service.foodVoteOptionDao.createOption).toHaveBeenCalledTimes(2);
    expect(
      service.foodVoteOptionDao.createOption.mock.calls.map(item => item[0].storeId)
    ).toEqual(["s1", "s2"]);
  });
});

describe("FoodVoteService.getVoteDetail（D4-1）", () => {
  test("投票不存在抛 40400", async () => {
    const service = makeService();
    service.foodVoteDao.findVote = jest.fn().mockResolvedValue(null);

    await expect(
      service.getVoteDetail({ voteId: "v1", circleId: "c1", userId: "u1" })
    ).rejects.toMatchObject({ bizCode: 40400 });
  });

  test("返回票数、我的选择与店铺坐标", async () => {
    const service = makeService();
    service.foodVoteDao.findVote = jest.fn().mockResolvedValue(openVote);
    service.foodVoteOptionDao.listByVoteId = jest.fn().mockResolvedValue([
      {
        id: "o1",
        storeId: "s1",
        storeName: "店1",
        storeCity: null,
        storeAddress: "A",
        storeLocation: "104.06,30.55",
        sortNo: 0
      },
      {
        id: "o2",
        storeId: "s2",
        storeName: "店2",
        storeCity: null,
        storeAddress: "B",
        storeLocation: "104.07,30.56",
        sortNo: 1
      }
    ]);
    service.foodVoteRecordDao.countByOption = jest.fn().mockResolvedValue([
      { optionId: "o1", voteCount: 2 },
      { optionId: "o2", voteCount: 1 }
    ]);
    service.foodVoteRecordDao.findMyRecord = jest
      .fn()
      .mockResolvedValue({ optionId: "o2" });

    const result = await service.getVoteDetail({
      voteId: "v1",
      circleId: "c1",
      userId: "u1"
    });

    expect(result.totalVotes).toBe(3);
    expect(result.isVoted).toBe(1);
    expect(result.myOptionId).toBe("o2");
    expect(result.options[0].voteCount).toBe(2);
    expect(result.options[1].isMine).toBe(true);
    expect(result.options[0].location).toBe("104.06,30.55");
    expect(result.circleMapId).toBe("m1");
  });

  test("已过截止时间自动结束", async () => {
    const service = makeService();
    service.foodVoteDao.findVote = jest
      .fn()
      .mockResolvedValueOnce({ ...openVote, deadline: "2000-01-01 00:00:00" })
      .mockResolvedValueOnce({ ...openVote, status: "closed" });

    const result = await service.getVoteDetail({
      voteId: "v1",
      circleId: "c1",
      userId: "u1"
    });

    expect(service.foodVoteDao.closeVote).toHaveBeenCalledWith("v1", "c1");
    expect(result.status).toBe("closed");
  });
});

describe("FoodVoteService.chooseOption（D4-1）", () => {
  test("投票已结束抛 40901", async () => {
    const service = makeService();
    service.foodVoteDao.findVote = jest
      .fn()
      .mockResolvedValue({ ...openVote, status: "closed" });

    await expect(
      service.chooseOption({
        voteId: "v1",
        circleId: "c1",
        userId: "u1",
        optionId: "o1"
      })
    ).rejects.toMatchObject({ bizCode: 40901 });
  });

  test("选项不存在抛 40400", async () => {
    const service = makeService();
    service.foodVoteDao.findVote = jest.fn().mockResolvedValue(openVote);
    service.foodVoteOptionDao.findOption = jest.fn().mockResolvedValue(null);

    await expect(
      service.chooseOption({
        voteId: "v1",
        circleId: "c1",
        userId: "u1",
        optionId: "o9"
      })
    ).rejects.toMatchObject({ bizCode: 40400 });
  });

  test("改票走唯一键 upsert 并返回最新详情", async () => {
    const service = makeService();
    service.foodVoteDao.findVote = jest.fn().mockResolvedValue(openVote);
    service.foodVoteOptionDao.findOption = jest.fn().mockResolvedValue({ id: "o2" });
    service.getVoteDetail = jest.fn().mockResolvedValue({ myOptionId: "o2" });

    const result = await service.chooseOption({
      voteId: "v1",
      circleId: "c1",
      userId: "u1",
      optionId: "o2"
    });

    expect(result.myOptionId).toBe("o2");
    expect(service.foodVoteRecordDao.upsertRecord).toHaveBeenCalledTimes(1);
    expect(service.foodVoteRecordDao.upsertRecord.mock.calls[0][0]).toMatchObject({
      voteId: "v1",
      optionId: "o2",
      userId: "u1"
    });
  });
});

describe("FoodVoteService.closeVote（D4-1）", () => {
  test("非发起人且非管理员抛 40301", async () => {
    const service = makeService();
    service.foodVoteDao.findVote = jest.fn().mockResolvedValue(openVote);

    await expect(
      service.closeVote({
        voteId: "v1",
        circleId: "c1",
        userId: "u2",
        role: "member"
      })
    ).rejects.toMatchObject({ bizCode: 40301 });
  });

  test("管理员可结束他人发起的投票", async () => {
    const service = makeService();
    service.foodVoteDao.findVote = jest.fn().mockResolvedValue(openVote);
    service.foodVoteDao.closeVote = jest.fn().mockResolvedValue(1);
    service.getVoteDetail = jest.fn().mockResolvedValue({ status: "closed" });

    const result = await service.closeVote({
      voteId: "v1",
      circleId: "c1",
      userId: "u2",
      role: "admin"
    });

    expect(result.status).toBe("closed");
  });

  test("结束后仅得票最高的店铺转入收藏", async () => {
    const service = makeService();
    service.foodVoteDao.findVote = jest.fn().mockResolvedValue(openVote);
    service.foodVoteDao.closeVote = jest.fn().mockResolvedValue(1);
    service.foodVoteRecordDao.countByOption = jest.fn().mockResolvedValue([
      { optionId: "o1", voteCount: 3 },
      { optionId: "o2", voteCount: 1 }
    ]);
    service.foodVoteOptionDao.listByVoteId = jest.fn().mockResolvedValue([
      { id: "o1", storeId: "s1" },
      { id: "o2", storeId: "s2" }
    ]);
    service.getVoteDetail = jest.fn().mockResolvedValue({ status: "closed" });

    await service.closeVote({
      voteId: "v1",
      circleId: "c1",
      userId: "u1",
      role: "owner"
    });

    expect(service.lightStoreDao.markCollected).toHaveBeenCalledTimes(1);
    expect(service.lightStoreDao.markCollected).toHaveBeenCalledWith(["s1"]);
  });

  test("重复结束抛 40901", async () => {
    const service = makeService();
    service.foodVoteDao.findVote = jest.fn().mockResolvedValue(openVote);
    service.foodVoteDao.closeVote = jest.fn().mockResolvedValue(0);

    await expect(
      service.closeVote({
        voteId: "v1",
        circleId: "c1",
        userId: "u1",
        role: "owner"
      })
    ).rejects.toMatchObject({ bizCode: 40901 });
  });
});

describe("FoodVoteService.listVotes（D4-1）", () => {
  test("过滤到期投票并返回我的选择与总票数", async () => {
    const service = makeService();
    service.foodVoteDao.listVotes = jest.fn().mockResolvedValue([
      { ...openVote },
      { ...openVote, id: "v2", status: "closed", circleMapId: null }
    ]);
    service.foodVoteDao.countVotes = jest.fn().mockResolvedValue(2);
    service.foodVoteRecordDao.countByVoteIds = jest
      .fn()
      .mockResolvedValue([{ voteId: "v1", total: 3 }]);
    service.foodVoteRecordDao.listMyRecords = jest
      .fn()
      .mockResolvedValue([{ voteId: "v1", optionId: "o1" }]);

    const result = await service.listVotes({
      circleId: "c1",
      userId: "u1",
      page: 1,
      size: 10
    });

    expect(service.foodVoteDao.listExpiredVoteIds).toHaveBeenCalledWith("c1");
    expect(result.total).toBe(2);
    expect(result.list[0]).toMatchObject({
      id: "v1",
      totalVotes: 3,
      isVoted: 1,
      myOptionId: "o1"
    });
    expect(result.list[1]).toMatchObject({
      id: "v2",
      totalVotes: 0,
      isVoted: 0,
      myOptionId: null
    });
  });

  test("到期投票自动结束并只收藏最高票店铺", async () => {
    const service = makeService();
    service.foodVoteDao.listExpiredVoteIds = jest
      .fn()
      .mockResolvedValue(["v1"]);
    service.foodVoteDao.closeVote = jest.fn().mockResolvedValue(1);
    service.foodVoteRecordDao.countByOption = jest.fn().mockResolvedValue([
      { optionId: "o1", voteCount: 0 },
      { optionId: "o2", voteCount: 2 }
    ]);
    service.foodVoteOptionDao.listByVoteId = jest.fn().mockResolvedValue([
      { id: "o1", storeId: "s1" },
      { id: "o2", storeId: "s2" }
    ]);
    service.foodVoteParticipantDao.listByVoteIds = jest
      .fn()
      .mockResolvedValue([]);

    await service.listVotes({ circleId: "c1", userId: "u1", page: 1, size: 10 });

    expect(service.foodVoteDao.closeVote).toHaveBeenCalledWith("v1", "c1");
    expect(service.lightStoreDao.markCollected).toHaveBeenCalledWith(["s2"]);
  });
});
