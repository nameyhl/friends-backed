import { jest } from "@jest/globals";
import CircleMapService from "../services/circleMap.service.js";

const normalizedAddress = {
  province: "浙江省",
  city: "杭州市",
  district: "西湖区",
  township: "西溪街道",
  street: "西溪街道",
  formatted_address: "浙江省杭州市西湖区西溪街道",
  adcode: "330106",
  location_level: "street",
};

const createPoint = (id, longitude = "120.1", latitude = "30.2") => ({
  id,
  circleId: "circle-1",
  longitude,
  latitude,
});

describe("CircleMapService.resolveAddressFields", () => {
  let service;

  beforeEach(() => {
    service = new CircleMapService();
  });

  test("返回可持久化字段并剔除 adcode", async () => {
    service.amapService.reverseGeocode = async () => ({});
    service.amapService.normalizeReverseGeocode = () => ({ ...normalizedAddress });

    const result = await service.resolveAddressFields("120.1", "30.2");

    expect(result.adcode).toBeUndefined();
    expect(result).toEqual({
      province: "浙江省",
      city: "杭州市",
      district: "西湖区",
      township: "西溪街道",
      street: "西溪街道",
      formatted_address: "浙江省杭州市西湖区西溪街道",
      location_level: "street",
    });
  });

  test("经纬度非法时直接抛错且不请求高德", async () => {
    const reverseGeocode = jest.fn();
    service.amapService.reverseGeocode = reverseGeocode;

    await expect(
      service.resolveAddressFields("abc", "30.2")
    ).rejects.toThrow("经纬度无效，无法解析地址");
    expect(reverseGeocode).not.toHaveBeenCalled();
  });

  test("失败后按 maxRetries 重试", async () => {
    const reverseGeocode = jest
      .fn()
      .mockRejectedValueOnce(new Error("timeout"))
      .mockRejectedValueOnce(new Error("timeout"))
      .mockResolvedValueOnce({});
    service.amapService.reverseGeocode = reverseGeocode;
    service.amapService.normalizeReverseGeocode = () => ({ ...normalizedAddress });

    const result = await service.resolveAddressFields("120.1", "30.2", 2);

    expect(reverseGeocode).toHaveBeenCalledTimes(3);
    expect(result.city).toBe("杭州市");
  });

  test("重试耗尽后抛出最后一次错误", async () => {
    service.amapService.reverseGeocode = jest
      .fn()
      .mockRejectedValueOnce(new Error("第一次失败"))
      .mockRejectedValueOnce(new Error("第二次失败"));

    await expect(
      service.resolveAddressFields("120.1", "30.2", 1)
    ).rejects.toThrow("第二次失败");
  });
});

describe("CircleMapService.backfillCircleMapAddresses", () => {
  let service;
  let model;

  beforeEach(() => {
    service = new CircleMapService();
    model = service.circleMapModel;
    service.amapService.reverseGeocode = async () => ({});
    service.amapService.normalizeReverseGeocode = () => ({ ...normalizedAddress });
  });

  test("按游标分批回填并写入地址字段", async () => {
    const queries = [];
    model.getPointsNeedingAddressBackfill = async (options) => {
      queries.push(options);
      return queries.length === 1
        ? [createPoint("map-1"), createPoint("map-2")]
        : [];
    };
    const updates = [];
    model.updateAddressById = async (id, address) => {
      updates.push({ id, address });
      return { affectedRows: 1 };
    };

    const stats = await service.backfillCircleMapAddresses({
      circleId: "circle-1",
      batchSize: 2,
    });

    expect(stats).toEqual({
      scanned: 2,
      updated: 2,
      failed: 0,
      batches: 1,
      errors: [],
    });
    expect(queries[0]).toEqual({
      circleId: "circle-1",
      limit: 2,
      afterId: "",
    });
    expect(queries[1]).toEqual({
      circleId: "circle-1",
      limit: 2,
      afterId: "map-2",
    });
    expect(updates).toHaveLength(2);
    expect(updates[0].id).toBe("map-1");
    expect(updates[0].address.adcode).toBeUndefined();
    expect(updates[0].address.district).toBe("西湖区");
  });

  test("单条失败只记录错误，继续回填后续点位", async () => {
    model.getPointsNeedingAddressBackfill = async (options) =>
      options.afterId === "" ? [createPoint("map-1", "bad", "30.2"), createPoint("map-2")] : [];
    const updates = [];
    model.updateAddressById = async (id) => {
      updates.push(id);
      return { affectedRows: 1 };
    };

    const stats = await service.backfillCircleMapAddresses({
      batchSize: 2,
      maxRetries: 0,
    });

    expect(stats.scanned).toBe(2);
    expect(stats.updated).toBe(1);
    expect(stats.failed).toBe(1);
    expect(stats.errors[0].id).toBe("map-1");
    expect(stats.errors[0].message).toContain("经纬度无效");
    expect(updates).toEqual(["map-2"]);
  });

  test("dryRun 只解析不写库", async () => {
    let call = 0;
    model.getPointsNeedingAddressBackfill = async () => {
      call += 1;
      return call === 1 ? [createPoint("map-1")] : [];
    };
    const update = jest.fn();
    model.updateAddressById = update;

    const stats = await service.backfillCircleMapAddresses({
      batchSize: 10,
      dryRun: true,
    });

    expect(stats.scanned).toBe(1);
    expect(stats.updated).toBe(0);
    expect(update).not.toHaveBeenCalled();
  });

  test("batchSize 非法时抛错", async () => {
    await expect(
      service.backfillCircleMapAddresses({ batchSize: 0 })
    ).rejects.toThrow("batchSize 参数无效");
  });
});

describe("CircleMapService.createCircleMap", () => {
  test("新建点位复用地址解析并剔除 adcode", async () => {
    const service = new CircleMapService();
    service.amapService.reverseGeocode = async () => ({});
    service.amapService.normalizeReverseGeocode = () => ({ ...normalizedAddress });
    let created = null;
    service.circleMapModel.createCircleMap = async (data) => {
      created = data;
      return data;
    };

    await service.createCircleMap({ circleId: "circle-1", longitude: "120.1", latitude: "30.2" });

    expect(created.id).toBeTruthy();
    expect(created.city).toBe("杭州市");
    expect(created.adcode).toBeUndefined();
  });

  test("地址解析失败时仍创建点位", async () => {
    const service = new CircleMapService();
    service.amapService.reverseGeocode = async () => {
      throw new Error("高德不可用");
    };
    let created = null;
    service.circleMapModel.createCircleMap = async (data) => {
      created = data;
      return data;
    };

    await service.createCircleMap({ circleId: "circle-1", longitude: "120.1", latitude: "30.2" });

    expect(created.id).toBeTruthy();
    expect(created.city).toBeUndefined();
  });
});
