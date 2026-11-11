import CircleMapService from "../services/circleMap.service.js";
import CircleMapModel from "../dao/circleMap.dao.js";
import { BIZ } from "../configs/errors.js";

describe("CircleMapService 创建点位可见范围（D8-2）", () => {
  let service;
  let created;
  let replaced;

  beforeEach(() => {
    service = new CircleMapService();
    created = [];
    replaced = [];
    service.resolveAddressFields = async () => ({});
    service.circleMapModel.transaction = async callback => callback({});
    service.circleMapModel.createCircleMap = async data => {
      created.push(data);
      return data;
    };
    service.circleMapModel.replaceVisibilityUsers = async (id, userIds) => {
      replaced.push({ id, userIds });
    };
  });

  test("缺省可见范围为圈子全员，不写授权表", async () => {
    const result = await service.createCircleMap({
      circleId: "circle-1",
      creator: "user-1",
      longitude: 120.1,
      latitude: 30.2,
    });

    expect(result.visibility).toBe("circle");
    expect(result.visibleUserIds).toEqual([]);
    expect(created).toHaveLength(1);
    expect(created[0].visibility).toBe("circle");
    expect(replaced).toHaveLength(0);
  });

  test("仅自己可见时不写授权表", async () => {
    const result = await service.createCircleMap({
      circleId: "circle-1",
      creator: "user-1",
      visibility: "self",
      visibleUserIds: ["user-2"],
    });

    expect(result.visibility).toBe("self");
    expect(result.visibleUserIds).toEqual(["user-2"]);
    expect(replaced).toHaveLength(0);
  });

  test("指定成员去重并剔除创建者后写入授权表", async () => {
    const result = await service.createCircleMap({
      circleId: "circle-1",
      creator: "user-1",
      visibility: "custom",
      visibleUserIds: ["user-2", "user-2", "user-1", " "],
    });

    expect(result.visibleUserIds).toEqual(["user-2"]);
    expect(replaced).toEqual([{ id: result.id, userIds: ["user-2"] }]);
  });

  test("指定成员为空时抛 40000", async () => {
    await expect(
      service.createCircleMap({
        circleId: "circle-1",
        creator: "user-1",
        visibility: "custom",
        visibleUserIds: [],
      })
    ).rejects.toMatchObject({
      bizCode: BIZ.VALIDATION,
      message: "请选择可见成员",
    });
    expect(created).toHaveLength(0);
  });

  test("指定成员超过 50 人时抛 40000", async () => {
    const visibleUserIds = Array.from({ length: 52 }, (_, index) => `user-${index}`);

    await expect(
      service.createCircleMap({
        circleId: "circle-1",
        creator: "user-1",
        visibility: "custom",
        visibleUserIds,
      })
    ).rejects.toMatchObject({
      bizCode: BIZ.VALIDATION,
      message: "指定成员最多 50 人",
    });
  });

  test("非法可见范围回退圈子全员", async () => {
    const result = await service.createCircleMap({
      circleId: "circle-1",
      creator: "user-1",
      visibility: "public",
    });

    expect(result.visibility).toBe("circle");
    expect(replaced).toHaveLength(0);
  });
});

describe("CircleMapService.getFootprintReport（D6-1）", () => {
  let service;
  let calls;
  const currentYear = new Date().getFullYear();

  beforeEach(() => {
    service = new CircleMapService();
    calls = [];
    service.circleMapModel.getFootprintReportStats = async options => {
      calls.push(options);
      return {
        pointCount: 3,
        photoCount: 8,
        activityCount: 2,
        storeCount: 4,
        topCity: "杭州市",
        topMonth: 5,
        photos: [
          {
            path: "/file/1/a.png",
            thumbPath: "/file/1/a_thumb.png",
            createdAt: new Date("2025-05-01T10:00:00+08:00"),
            address: "浙江省杭州市西湖区",
          },
        ],
        stores: [
          {
            id: "store-1",
            name: "老王火锅",
            address: "浙江省杭州市西湖区",
            createdAt: new Date("2025-05-02T10:00:00+08:00"),
          },
        ],
      };
    };
  });

  test("缺省年份取当年并按自然年切分", async () => {
    const result = await service.getFootprintReport({
      circleId: "circle-1",
      userId: "user-1",
    });

    expect(result.year).toBe(currentYear);
    expect(calls[0]).toEqual({
      circleId: "circle-1",
      userId: "user-1",
      startTime: `${currentYear}-01-01 00:00:00`,
      endTime: `${currentYear + 1}-01-01 00:00:00`,
    });
  });

  test("返回 6 项统计并映射代表照片", async () => {
    const result = await service.getFootprintReport({
      circleId: "circle-1",
      userId: "user-1",
      year: "2025",
    });

    expect(result).toMatchObject({
      year: 2025,
      pointCount: 3,
      photoCount: 8,
      activityCount: 2,
      storeCount: 4,
      topCity: "杭州市",
      topMonth: 5,
    });
    expect(result.photos).toEqual([
      {
        path: "/file/1/a.png",
        thumbPath: "/file/1/a_thumb.png",
        createdAt: "2025-05-01 10:00:00",
        address: "浙江省杭州市西湖区",
      },
    ]);
    expect(result.stores).toEqual([
      {
        id: "store-1",
        name: "老王火锅",
        address: "浙江省杭州市西湖区",
        createdAt: "2025-05-02 10:00:00",
      },
    ]);
  });

  test("年份越界抛 40000", async () => {
    await expect(
      service.getFootprintReport({
        circleId: "circle-1",
        userId: "user-1",
        year: 1999,
      })
    ).rejects.toMatchObject({ bizCode: BIZ.VALIDATION, message: "年份不合法" });

    await expect(
      service.getFootprintReport({
        circleId: "circle-1",
        userId: "user-1",
        year: currentYear + 1,
      })
    ).rejects.toMatchObject({ bizCode: BIZ.VALIDATION, message: "年份不合法" });

    expect(calls).toHaveLength(0);
  });
});

describe("CircleMapModel.getFootprintReportStats（D6-1）", () => {
  let model;
  let queries;

  beforeEach(() => {
    model = new CircleMapModel();
    queries = [];
    const rows = [
      [{ pointCount: 3 }],
      [{ photoCount: 8 }],
      [{ activityCount: 2 }],
      [{ storeCount: 4 }],
      [{ city: "杭州市", c: 3 }],
      [{ month: "5", c: 2 }],
      [{ path: "/file/1/a.png", thumbPath: null, createdAt: "2025-05-01", address: "杭州市" }],
      [{ id: "store-1", name: "老王火锅", address: "杭州市", createdAt: "2025-05-02" }],
    ];
    model.querySql = async (sql, params) => {
      queries.push({ sql, params });
      return rows[queries.length - 1] || [];
    };
  });

  test("并行聚合 8 条查询并应用可见范围", async () => {
    const result = await model.getFootprintReportStats({
      circleId: "circle-1",
      userId: "user-1",
      startTime: "2025-01-01 00:00:00",
      endTime: "2026-01-01 00:00:00",
    });

    expect(queries).toHaveLength(8);
    const visibilityQueries = queries.filter(query =>
      query.sql.includes("circle_map_visibility")
    );
    expect(visibilityQueries).toHaveLength(7);
    visibilityQueries.forEach(query => {
      expect(query.params).toEqual([
        "circle-1",
        "2025-01-01 00:00:00",
        "2026-01-01 00:00:00",
        "user-1",
        "user-1",
        "user-1",
      ]);
    });
    expect(queries[2].sql).toContain("startTime");
    expect(result).toEqual({
      pointCount: 3,
      photoCount: 8,
      activityCount: 2,
      storeCount: 4,
      topCity: "杭州市",
      topMonth: 5,
      photos: [
        {
          path: "/file/1/a.png",
          thumbPath: null,
          createdAt: "2025-05-01",
          address: "杭州市",
        },
      ],
      stores: [
        {
          id: "store-1",
          name: "老王火锅",
          address: "杭州市",
          createdAt: "2025-05-02",
        },
      ],
    });
  });

  test("无数据时返回零值与空月份", async () => {
    model.querySql = async () => [];

    const result = await model.getFootprintReportStats({
      circleId: "circle-1",
      userId: "user-1",
      startTime: "2025-01-01 00:00:00",
      endTime: "2026-01-01 00:00:00",
    });

    expect(result).toEqual({
      pointCount: 0,
      photoCount: 0,
      activityCount: 0,
      storeCount: 0,
      topCity: "",
      topMonth: null,
      photos: [],
      stores: [],
    });
  });
});
