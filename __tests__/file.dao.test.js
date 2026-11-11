import FileDao from "../dao/file.dao.js";

describe("FileDao.getScopedPictures 照片范围查询", () => {
  let dao;
  let queries;

  beforeEach(() => {
    dao = new FileDao();
    queries = [];
    dao.querySql = async (sql, params) => {
      queries.push({ sql, params });
      return [];
    };
  });

  test("单点位查询按 circleMapId 过滤并排除已删除数据", async () => {
    await dao.getScopedPictures("circle-1", {
      scope: "point",
      circleMapId: "map-1",
    });

    const { sql, params } = queries[0];
    expect(sql).toContain("f.isDelete = 0");
    expect(sql).toContain("m.isDelete = 0");
    expect(sql).toContain("m.circleId = ?");
    expect(sql).toContain("m.id = ?");
    expect(sql).toContain("circle_map_visibility");
    expect(params).toEqual(["circle-1", "", "", "", "map-1", 21]);
  });

  test("城市查询使用城市兜底表达式", async () => {
    await dao.getScopedPictures("circle-1", {
      scope: "city",
      city: "杭州市",
    });

    const { sql, params } = queries[0];
    expect(sql).toContain(
      "COALESCE(NULLIF(m.city, ''), NULLIF(m.province, ''), NULLIF(m.address, '')) = ?"
    );
    expect(params).toEqual(["circle-1", "", "", "", "杭州市", 21]);
  });

  test("街道查询同时限定城市，避免跨城市同名街道串数据", async () => {
    await dao.getScopedPictures("circle-1", {
      scope: "street",
      city: "杭州市",
      district: "西湖区",
      township: "西溪街道",
    });

    const { sql, params } = queries[0];
    expect(sql).toContain(
      "COALESCE(NULLIF(m.city, ''), NULLIF(m.province, ''), NULLIF(m.address, '')) = ?"
    );
    expect(sql).toContain("COALESCE(m.district, '') = ?");
    expect(sql).toContain("COALESCE(m.township, '') = ?");
    expect(params).toEqual([
      "circle-1",
      "",
      "",
      "",
      "杭州市",
      "西湖区",
      "西溪街道",
      21,
    ]);
  });

  test("街道查询未传城市时不追加城市条件，缺失区县街道按空串匹配", async () => {
    await dao.getScopedPictures("circle-1", { scope: "street" });

    const { sql, params } = queries[0];
    expect(sql).not.toContain("NULLIF(m.city, '')");
    expect(sql).toContain("COALESCE(m.district, '') = ?");
    expect(sql).toContain("COALESCE(m.township, '') = ?");
    expect(params).toEqual(["circle-1", "", "", "", "", "", 21]);
  });

  test("时间范围与游标条件按顺序拼接", async () => {
    await dao.getScopedPictures("circle-1", {
      scope: "point",
      circleMapId: "map-1",
      startTime: "2026-01-01 00:00:00",
      endTime: "2026-02-01 00:00:00",
      cursor: { createdAt: "2026-01-15 10:00:00", id: "file-9" },
      limit: 5,
    });

    const { sql, params } = queries[0];
    expect(sql).toContain("f.createdAt >= ?");
    expect(sql).toContain("f.createdAt <= ?");
    expect(sql).toContain("(f.createdAt < ? OR (f.createdAt = ? AND f.id < ?))");
    expect(sql).toContain("ORDER BY f.createdAt DESC, f.id DESC");
    expect(sql).toContain("LIMIT ?");
    expect(params).toEqual([
      "circle-1",
      "",
      "",
      "",
      "map-1",
      "2026-01-01 00:00:00",
      "2026-02-01 00:00:00",
      "2026-01-15 10:00:00",
      "2026-01-15 10:00:00",
      "file-9",
      6,
    ]);
  });

  test("非法 scope 直接抛出异常且不访问数据库", async () => {
    await expect(
      dao.getScopedPictures("circle-1", { scope: "unknown" })
    ).rejects.toThrow("scope 参数无效");
    expect(queries).toHaveLength(0);
  });
});
