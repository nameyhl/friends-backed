import CircleMapService from "../services/circleMap.service.js";
import { buildFootprintPoster } from "../utils/poster.js";

const emptyStats = {
  pointCount: 0,
  photoCount: 0,
  activityCount: 0,
  storeCount: 0,
  topCity: "",
  topMonth: null,
  photos: [],
  stores: [],
};

describe("buildFootprintPoster（D6-2 后端长图）", () => {
  test("无照片无店铺时输出 750 宽 PNG", async () => {
    const result = await buildFootprintPoster({ year: 2026, ...emptyStats });

    expect(result.width).toBe(750);
    expect(result.height).toBe(2000);
    expect(result.buffer.subarray(0, 4).toString("hex")).toBe("89504e47");
  });

  test("照片与店铺较多时自动加高长图", async () => {
    const result = await buildFootprintPoster({
      year: 2026,
      ...emptyStats,
      photoCount: 9,
      photos: Array.from({ length: 9 }, (_, index) => ({
        path: `/file/missing/photo-${index}.png`,
      })),
      storeCount: 12,
      stores: Array.from({ length: 12 }, (_, index) => ({
        id: `store-${index}`,
        name: `测试店铺 ${index + 1}`,
        address: "浙江省杭州市西湖区",
      })),
    });

    expect(result.width).toBe(750);
    expect(result.height).toBeGreaterThan(2000);
    expect(result.buffer.subarray(0, 4).toString("hex")).toBe("89504e47");
  });
});

describe("CircleMapService.getFootprintPoster（D6-2）", () => {
  test("返回 PNG Data URL 与尺寸", async () => {
    const service = new CircleMapService();
    service.circleMapModel.getFootprintReportStats = async () => ({
      ...emptyStats,
    });

    const result = await service.getFootprintPoster({
      circleId: "circle-1",
      userId: "user-1",
      year: 2025,
    });

    expect(result.image.startsWith("data:image/png;base64,")).toBe(true);
    expect(result.width).toBe(750);
    expect(result.height).toBe(2000);
  });
});
