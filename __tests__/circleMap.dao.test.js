import CircleMapModel from "../dao/circleMap.dao.js";

describe("CircleMapModel 地图聚合", () => {
  let model;
  let queries;

  beforeEach(() => {
    model = new CircleMapModel();
    queries = [];
    model.querySql = async (sql, params) => {
      queries.push({ sql, params });
      return [];
    };
  });

  test("城市聚合按城市表达式分组并过滤已删除数据", async () => {
    await model.getCityAggregateByCircleId("circle-1");

    expect(queries).toHaveLength(1);
    const { sql, params } = queries[0];
    expect(sql).toContain(
      "COALESCE(NULLIF(circle_map.city, ''), NULLIF(circle_map.province, ''), NULLIF(circle_map.address, ''))"
    );
    expect(sql).toContain("COUNT(DISTINCT");
    expect(sql).toContain("circle_map.isDelete = 0");
    expect(sql).toContain("GROUP BY");
    expect(sql).toContain("photo.photoTotal");
    expect(sql).toContain("circle_map_visibility");
    expect(params).toEqual(["circle-1", "", "", ""]);
  });

  test("街道聚合仅统计区县与街道均非空的点位", async () => {
    await model.getStreetAggregateByCircleId("circle-1");

    const { sql, params } = queries[0];
    expect(sql).toContain("CONCAT(circle_map.district, circle_map.township) AS street");
    expect(sql).toContain(
      "COALESCE(circle_map.district, '') <> '' AND COALESCE(circle_map.township, '') <> ''"
    );
    expect(sql).toContain("GROUP BY");
    expect(sql).toContain("circle_map_visibility");
    expect(params).toEqual(["circle-1", "", "", ""]);
  });

  test("聚合结果补全 level 与唯一 key", async () => {
    model.getCityAggregateByCircleId = async () => [
      { city: "杭州市", pointCount: 2 },
    ];
    model.getStreetAggregateByCircleId = async () => [
      { city: "杭州市", district: "西湖区", township: "西溪街道", pointCount: 1 },
    ];

    const result = await model.getCircleMapAggregateByCircleId("circle-1");

    expect(result).toEqual([
      { city: "杭州市", pointCount: 2, level: "city", key: "city:杭州市" },
      {
        city: "杭州市",
        district: "西湖区",
        township: "西溪街道",
        pointCount: 1,
        level: "street",
        key: "street:杭州市:西湖区:西溪街道",
      },
    ]);
  });
});

describe("CircleMapModel 地址回填", () => {
  let model;
  let queries;

  beforeEach(() => {
    model = new CircleMapModel();
    queries = [];
    model.querySql = async (sql, params) => {
      queries.push({ sql, params });
      return [];
    };
    model.executeSql = async (sql, params) => {
      queries.push({ sql, params });
      return { affectedRows: 1 };
    };
  });

  test("分页查询缺失地址字段的点位并拼接圈子与游标条件", async () => {
    await model.getPointsNeedingAddressBackfill({
      circleId: "circle-1",
      limit: 20,
      afterId: "map-10",
    });

    const { sql, params } = queries[0];
    expect(sql).toContain("isDelete = 0");
    expect(sql).toContain("COALESCE(province, '') = ''");
    expect(sql).toContain("COALESCE(city, '') = ''");
    expect(sql).toContain("COALESCE(district, '') = ''");
    expect(sql).toContain("COALESCE(township, '') = ''");
    expect(sql).toContain("circleId = ?");
    expect(sql).toContain("id > ?");
    expect(sql).toContain("ORDER BY id ASC");
    expect(params).toEqual(["circle-1", "map-10", 20]);
  });

  test("不传圈子与游标时只带缺失条件", async () => {
    await model.getPointsNeedingAddressBackfill({ limit: 5 });

    const { sql, params } = queries[0];
    expect(sql).not.toContain("circleId = ?");
    expect(sql).not.toContain("id > ?");
    expect(params).toEqual([5]);
  });

  test("回填只更新白名单字段并追加更新时间", async () => {
    await model.updateAddressById("map-1", {
      province: "浙江省",
      city: "杭州市",
      district: "西湖区",
      township: "西溪街道",
      location_level: "street",
      adcode: "330106",
      unknownField: "x",
    });

    const { sql, params } = queries[0];
    expect(sql).toContain("province = ?");
    expect(sql).toContain("city = ?");
    expect(sql).toContain("district = ?");
    expect(sql).toContain("township = ?");
    expect(sql).toContain("location_level = ?");
    expect(sql).toContain("updatedAt = NOW()");
    expect(sql).not.toContain("adcode");
    expect(sql).not.toContain("unknownField");
    expect(sql).toContain("WHERE id = ? AND isDelete = 0");
    expect(params).toEqual([
      "浙江省",
      "杭州市",
      "西湖区",
      "西溪街道",
      "street",
      "map-1",
    ]);
  });

  test("没有可更新字段时不执行更新", async () => {
    const result = await model.updateAddressById("map-1", { adcode: "330106" });

    expect(result).toBeNull();
    expect(queries).toHaveLength(0);
  });

  test("统计地址层级填充率并支持按圈子过滤", async () => {
    await model.getAddressFillStats("circle-1");

    const { sql, params } = queries[0];
    expect(sql).toContain("COUNT(*) AS total");
    expect(sql).toContain("townshipCount");
    expect(sql).toContain("isDelete = 0");
    expect(sql).toContain("circleId = ?");
    expect(params).toEqual(["circle-1"]);
  });
});
