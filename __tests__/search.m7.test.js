import { jest } from "@jest/globals";
import SearchDao from "../dao/search.dao.js";
import SearchService from "../services/search.service.js";

/**
 * 构造注入了 mock DAO 的搜索服务
 */
function makeService() {
  const service = new SearchService();
  service.searchDao.searchPoints = jest.fn().mockResolvedValue([]);
  service.searchDao.searchPhotos = jest.fn().mockResolvedValue([]);
  service.searchDao.searchStores = jest.fn().mockResolvedValue([]);
  service.searchDao.searchActivities = jest.fn().mockResolvedValue([]);
  service.searchDao.searchMembers = jest.fn().mockResolvedValue([]);
  return service;
}

/**
 * 构造 mock 了 querySql 的 DAO，并返回捕获到的 SQL 与参数
 */
function makeDao() {
  const dao = new SearchDao();
  dao.querySql = jest.fn().mockResolvedValue([]);
  return dao;
}

describe("SearchService.search（D9-1）", () => {
  test("空关键词抛 40000 且不查询数据库", async () => {
    const service = makeService();
    await expect(
      service.search({ circleId: "c1", userId: "u1", keyword: "   " })
    ).rejects.toMatchObject({ bizCode: 40000 });
    expect(service.searchDao.searchPoints).not.toHaveBeenCalled();
  });

  test("按固定顺序返回 5 个分组并透传圈子与用户", async () => {
    const service = makeService();
    const result = await service.search({
      circleId: "c1",
      userId: "u1",
      keyword: "  成都  ",
    });

    expect(service.searchDao.searchPoints).toHaveBeenCalledWith({
      circleId: "c1",
      userId: "u1",
      keyword: "成都",
      limit: 50,
    });
    expect(result.keyword).toBe("成都");
    expect(result.groups.map(group => group.key)).toEqual([
      "point",
      "photo",
      "store",
      "activity",
      "member",
    ]);
    expect(result.groups.map(group => group.label)).toEqual([
      "地点",
      "照片",
      "店铺",
      "活动",
      "成员",
    ]);
    expect(result.total).toBe(0);
  });

  test("分组 total 等于返回条数且总数为各组之和", async () => {
    const service = makeService();
    service.searchDao.searchPoints = jest.fn().mockResolvedValue([
      { id: "m1", name: "成都泛悦广场", address: "四川省成都市", description: "" },
      { id: "m2", name: null, address: "成都东站", description: "成都得第一个家" },
    ]);
    service.searchDao.searchActivities = jest
      .fn()
      .mockResolvedValue([{ id: "a1", name: "成都徒步" }]);

    const result = await service.search({
      circleId: "c1",
      userId: "u1",
      keyword: "成都",
    });

    const point = result.groups.find(group => group.key === "point");
    const activity = result.groups.find(group => group.key === "activity");
    expect(point.total).toBe(2);
    expect(point.list).toHaveLength(2);
    expect(activity.total).toBe(1);
    expect(result.total).toBe(3);
  });

  test("结果项字段可直接用于前端展示并带兜底", async () => {
    const service = makeService();
    service.searchDao.searchPoints = jest.fn().mockResolvedValue([
      {
        id: "m2",
        name: null,
        address: "成都东站",
        description: "成都得第一个家",
        lng: "104.1",
        lat: null,
        longitude: "104.2",
        latitude: "30.6",
      },
    ]);
    service.searchDao.searchPhotos = jest.fn().mockResolvedValue([
      {
        id: "f1",
        circleMapId: "m2",
        path: "/file/a.jpg",
        thumbPath: null,
        description: "",
        pointName: null,
        pointAddress: "成都东站",
      },
    ]);
    service.searchDao.searchMembers = jest.fn().mockResolvedValue([
      { id: "u2", username: "user2", nickname: null, avatar: null },
    ]);

    const result = await service.search({
      circleId: "c1",
      userId: "u1",
      keyword: "成都",
    });

    const point = result.groups[0].list[0];
    expect(point.title).toBe("成都东站");
    expect(point.subtitle).toBe("成都得第一个家");
    expect(point.lng).toBeCloseTo(104.1);
    expect(point.lat).toBeCloseTo(30.6);

    const photo = result.groups[1].list[0];
    expect(photo.title).toBe("成都东站");
    expect(photo.subtitle).toBe("成都东站");
    expect(photo.thumbPath).toBe("/file/a.jpg");

    const member = result.groups[4].list[0];
    expect(member.title).toBe("user2");
  });

  test("关键词超长截断到 50 字", async () => {
    const service = makeService();
    const result = await service.search({
      circleId: "c1",
      userId: "u1",
      keyword: "成".repeat(80),
    });
    expect(result.keyword).toHaveLength(50);
  });
});

describe("SearchDao 查询 SQL（D9-1）", () => {
  test("地点查询先按圈子与可见范围过滤，再做关键词匹配", async () => {
    const dao = makeDao();
    await dao.searchPoints({
      circleId: "c1",
      userId: "u1",
      keyword: "成都",
      limit: 50,
    });

    const [sql, params] = dao.querySql.mock.calls[0];
    expect(sql).toContain("cm.circleId = ?");
    expect(sql).toContain("cm.isDelete = 0");
    expect(sql).toContain("circle_map_visibility");
    expect(sql).toContain("COALESCE(cm.name, '') LIKE ?");
    expect(params).toEqual(["c1", "%成都%", "%成都%", "u1", "u1", "u1", 50]);
  });

  test("照片查询关联点位可见范围并过滤已删除", async () => {
    const dao = makeDao();
    await dao.searchPhotos({
      circleId: "c1",
      userId: "u1",
      keyword: "日落",
      limit: 50,
    });

    const [sql, params] = dao.querySql.mock.calls[0];
    expect(sql).toContain("INNER JOIN circle_map cm ON cm.id = f.circleMapId");
    expect(sql).toContain("f.isDelete = 0");
    expect(sql).toContain("circle_map_visibility");
    expect(params).toEqual(["c1", "%日落%", "u1", "u1", "u1", 50]);
  });

  test("店铺查询只搜收藏状态并应用点位可见范围", async () => {
    const dao = makeDao();
    await dao.searchStores({
      circleId: "c1",
      userId: "u1",
      keyword: "面馆",
      limit: 50,
    });

    const [sql, params] = dao.querySql.mock.calls[0];
    expect(sql).toContain("s.status = 'collected'");
    expect(sql).toContain("circle_map_visibility");
    expect(params).toEqual(["c1", "%面馆%", "u1", "u1", "u1", 50]);
  });

  test("活动查询限定圈子与未删除", async () => {
    const dao = makeDao();
    await dao.searchActivities({ circleId: "c1", keyword: "徒步", limit: 50 });

    const [sql, params] = dao.querySql.mock.calls[0];
    expect(sql).toContain("a.circleId = ?");
    expect(sql).toContain("a.isDelete = 0");
    expect(params).toEqual(["c1", "%徒步%", 50]);
  });

  test("成员查询限定圈子成员且用户名或昵称命中", async () => {
    const dao = makeDao();
    await dao.searchMembers({ circleId: "c1", keyword: "user", limit: 50 });

    const [sql, params] = dao.querySql.mock.calls[0];
    expect(sql).toContain("uc.circleId = ?");
    expect(sql).toContain("uc.isDelete = 0");
    expect(sql).toContain("COALESCE(u.username, '') LIKE ?");
    expect(sql).toContain("COALESCE(u.nickname, '') LIKE ?");
    expect(params).toEqual(["c1", "%user%", "%user%", 50]);
  });

  test("LIKE 通配符被转义，避免扩大匹配范围", async () => {
    const dao = makeDao();
    await dao.searchPoints({
      circleId: "c1",
      userId: "u1",
      keyword: "100%_a",
      limit: 50,
    });

    const [, params] = dao.querySql.mock.calls[0];
    expect(params[1]).toBe("%100\\%\\_a%");
  });
});
