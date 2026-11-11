import AmapService from "../services/amap.service.js";

describe("AmapService.normalizeReverseGeocode", () => {
  let service;

  beforeEach(() => {
    service = new AmapService();
  });

  test("解析完整的省市新区街道信息", () => {
    const result = service.normalizeReverseGeocode({
      regeocode: {
        formatted_address: "浙江省杭州市西湖区西溪街道文三路",
        addressComponent: {
          province: "浙江省",
          city: "杭州市",
          district: "西湖区",
          township: "西溪街道",
          street: "文三路",
          adcode: "330106",
        },
      },
    });

    expect(result).toEqual({
      province: "浙江省",
      city: "杭州市",
      district: "西湖区",
      township: "西溪街道",
      street: "西溪街道文三路",
      formatted_address: "浙江省杭州市西湖区西溪街道文三路",
      adcode: "330106",
      location_level: "street",
    });
  });

  test("直辖市的 city 为数组时取第一项", () => {
    const result = service.normalizeReverseGeocode({
      regeocode: {
        formatted_address: "北京市朝阳区望京街道",
        addressComponent: {
          province: "北京市",
          city: ["北京市"],
          district: "朝阳区",
          township: "望京街道",
          street: "",
        },
      },
    });

    expect(result.city).toBe("北京市");
    expect(result.location_level).toBe("street");
  });

  test("city 缺失时回落到省份", () => {
    const result = service.normalizeReverseGeocode({
      regeocode: {
        formatted_address: "浙江省杭州市",
        addressComponent: {
          province: "浙江省",
          city: [],
          district: "西湖区",
          township: "",
          street: "",
        },
      },
    });

    expect(result.city).toBe("浙江省");
    expect(result.location_level).toBe("city");
  });

  test("缺失字段返回空串，并用省市拼装地址兜底", () => {
    const result = service.normalizeReverseGeocode({
      regeocode: {
        addressComponent: {
          province: "浙江省",
          city: "杭州市",
          district: "西湖区",
        },
      },
    });

    expect(result.township).toBe("");
    expect(result.street).toBe("");
    expect(result.formatted_address).toBe("浙江省杭州市西湖区");
    expect(result.location_level).toBe("city");
  });

  test("响应为空时所有字段为空串", () => {
    const result = service.normalizeReverseGeocode(null);

    expect(result).toEqual({
      province: "",
      city: "",
      district: "",
      township: "",
      street: "",
      formatted_address: "",
      adcode: "",
      location_level: "city",
    });
  });
});
