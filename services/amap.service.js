import axios from "axios";

// 进程内缓存与节流：保护高德配额，避免同一查询高频穿透
const CACHE_MAX = 500;
const MIN_INTERVAL_MS = 320;
const CACHE_TTL_MS = {
  regeo: 24 * 60 * 60 * 1000,
  search: 60 * 1000,
};
const cache = new Map();
let lastRequestAt = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const readCache = (key) => {
  const item = cache.get(key);
  if (!item) return null;
  if (Date.now() > item.expireAt) {
    cache.delete(key);
    return null;
  }
  return item.value;
};

const writeCache = (key, value, ttl) => {
  if (cache.size >= CACHE_MAX) {
    cache.delete(cache.keys().next().value);
  }
  cache.set(key, { value, expireAt: Date.now() + ttl });
};

// 单进程内串行节流（约 3 QPS），避免并发打满高德配额
const throttle = async () => {
  const now = Date.now();
  const wait = lastRequestAt + MIN_INTERVAL_MS - now;
  lastRequestAt = Math.max(now, lastRequestAt + MIN_INTERVAL_MS);
  if (wait > 0) await sleep(wait);
};

class AmapService {
  normalizeReverseGeocode(response) {
    const result = response?.regeocode || {};
    const component = result.addressComponent || {};
    const value = (item) => (typeof item === "string" ? item.trim() : "");
    const province = value(component.province);
    const city = Array.isArray(component.city)
      ? value(component.city[0])
      : value(component.city);
    const district = value(component.district);
    const township = value(component.township);
    const street = value(component.street);
    const formattedAddress = value(result.formatted_address);
    const fallbackAddress = formattedAddress || [province, city, district].filter(Boolean).join("");

    return {
      province,
      city: city || province,
      district,
      township,
      street: [township, street].filter(Boolean).join(""),
      formatted_address: fallbackAddress,
      adcode: value(component.adcode),
      location_level: township || street ? "street" : "city",
    };
  }
  constructor() {
    this.baseUrl = process.env.AMAP_API_URL || "https://restapi.amap.com/v3";
  }

  getKey() {
    if (!process.env.AMAP_API_KEY) {
      throw new Error("AMAP_API_KEY 未配置");
    }
    return process.env.AMAP_API_KEY;
  }

  async request(path, params, ttl) {
    const cacheKey = `${path}?${JSON.stringify(params)}`;
    const cached = readCache(cacheKey);
    if (cached) return cached;
    await throttle();
    const response = await axios.get(`${this.baseUrl}${path}`, {
      params: { ...params, key: this.getKey(), output: "JSON" },
      timeout: 8000,
    });
    writeCache(cacheKey, response.data, ttl);
    return response.data;
  }

  async reverseGeocode(location) {
    if (!location || !/^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/.test(location)) {
      throw new Error("location 参数格式无效");
    }
    return this.request(
      "/geocode/regeo",
      { location: String(location).trim(), extensions: "all" },
      CACHE_TTL_MS.regeo
    );
  }

  async searchPlace({ keywords, location, city, page = 1, offset = 20 }) {
    const normalizedKeywords = String(keywords || "").trim();
    if (!normalizedKeywords) {
      throw new Error("keywords 参数不能为空");
    }
    const normalizedPage = Math.min(Math.max(Number.parseInt(page, 10) || 1, 1), 100);
    const normalizedOffset = Math.min(Math.max(Number.parseInt(offset, 10) || 20, 1), 50);
    return this.request(
      "/place/text",
      {
        keywords: normalizedKeywords.slice(0, 100),
        location,
        city,
        page: normalizedPage,
        offset: normalizedOffset,
        extensions: "all",
      },
      CACHE_TTL_MS.search
    );
  }

  async searchPlaceAround({ keywords, location, radius = 1000, page = 1, offset = 20 }) {
    if (!location || !/^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/.test(location)) {
      throw new Error("location 参数格式无效");
    }
    const normalizedPage = Math.min(Math.max(Number.parseInt(page, 10) || 1, 1), 100);
    const normalizedOffset = Math.min(Math.max(Number.parseInt(offset, 10) || 20, 1), 50);
    const normalizedRadius = Math.min(Math.max(Number.parseInt(radius, 10) || 1000, 1), 50000);
    return this.request(
      "/place/around",
      {
        location: String(location).trim(),
        keywords: String(keywords || "").trim().slice(0, 100) || undefined,
        radius: normalizedRadius,
        page: normalizedPage,
        offset: normalizedOffset,
        extensions: "all",
      },
      CACHE_TTL_MS.search
    );
  }
}

export default AmapService;
