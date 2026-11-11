/**
 * agentTools.business.js
 * M5 助手工具集：3 个只读工具（圈子上下文/地点搜索/逆地理）+ 4 个待确认提议工具
 * 约束：
 *   1) 工具签名不接收 circleId/userId，由服务端上下文注入，杜绝跨圈越权
 *   2) 所有写操作只生成 ai_action（pending），必须由用户在前端确认后走既有创建接口
 *   3) 坐标必须命中本会话 search_poi 白名单，坐标缺失时返回 missing 让模型追问
 */

import AmapService from "../services/amap.service.js";
import AiActionService from "../services/aiAction.service.js";
import CircleMapDao from "../dao/circleMap.dao.js";
import LightStoreDao from "../dao/ligntStore.dao.js";
import ActivityDao from "../dao/activity.dao.js";
import BindUserDao from "../dao/bindUser.dao.js";
import BizError, { BIZ } from "../configs/errors.js";

// ============ 工具定义（给模型看的说明书） ============

export const TOOLS_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "query_circle_context",
      description:
        "查询当前圈子的已有记录，用于回答“我们圈里有什么”。只能读取当前圈子。",
      parameters: {
        type: "object",
        properties: {
          scope: {
            type: "string",
            enum: ["recent_points", "recent_stores", "recent_activities", "members"],
            description:
              "recent_points=最近地点，recent_stores=最近点亮的店铺，recent_activities=最近活动，members=圈子成员"
          }
        },
        required: ["scope"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "search_poi",
      description:
        "按关键词或坐标搜索真实地点，返回候选 POI（含坐标）。用户要新建地点/店铺时必须先搜索，不能编造坐标。",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "地点关键词，如：'海底捞'、'咖啡店'" },
          city: { type: "string", description: "城市名，如：'成都'，可选" },
          lng: { type: "number", description: "中心点经度，与 lat 同时提供时优先周边搜索" },
          lat: { type: "number", description: "中心点纬度" },
          radius: { type: "number", description: "周边搜索半径（米），500-50000，默认 3000" },
          count: { type: "number", description: "返回条数，1-20，默认 10" }
        },
        required: []
      }
    }
  },
  {
    type: "function",
    function: {
      name: "regeo",
      description: "根据经纬度反查行政区划与地址，用于确认坐标对应的位置",
      parameters: {
        type: "object",
        properties: {
          lng: { type: "number", description: "经度" },
          lat: { type: "number", description: "纬度" }
        },
        required: ["lng", "lat"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "propose_create_map_point",
      description:
        "提议在圈子地图上新建一个地点（只生成待确认卡片，不直接写库）。坐标必须来自本次 search_poi 的结果。",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "地点名称，可选" },
          lng: { type: "number", description: "经度（来自 search_poi 结果）" },
          lat: { type: "number", description: "纬度（来自 search_poi 结果）" },
          address: { type: "string", description: "地址" },
          description: { type: "string", description: "备注，可选" }
        },
        required: ["lng", "lat", "address"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "propose_save_store",
      description:
        "提议点亮/收藏一家店铺（只生成待确认卡片）。坐标必须来自本次 search_poi 的结果。",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "店铺名称" },
          address: { type: "string", description: "店铺地址" },
          lng: { type: "number", description: "经度（来自 search_poi 结果）" },
          lat: { type: "number", description: "纬度（来自 search_poi 结果）" },
          tags: { type: "string", description: "标签，如：'火锅,聚餐'，可选" },
          comment: { type: "string", description: "推荐语，可选" }
        },
        required: ["name", "address", "lng", "lat"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "propose_create_activity",
      description: "提议发起一个圈子活动（只生成待确认卡片，不直接写库）",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "活动名称" },
          startTime: { type: "string", description: "开始时间，如 '2026-11-12 18:00'" },
          endTime: { type: "string", description: "结束时间，如 '2026-11-12 20:00'" },
          location: { type: "string", description: "活动地点名称" },
          lng: { type: "number", description: "地点经度，可选（必须来自 search_poi）" },
          lat: { type: "number", description: "地点纬度，可选（必须来自 search_poi）" },
          type: { type: "string", description: "活动类型，如：'聚餐'、'运动'，可选" },
          inviteeIds: {
            type: "array",
            items: { type: "string" },
            description: "邀请的成员 userId 列表，可选"
          },
          detail: { type: "string", description: "活动详情，可选" }
        },
        required: ["name", "startTime", "endTime", "location"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "propose_create_food_vote",
      description:
        "提议发起“今天吃什么”投票（只生成待确认卡片）。候选店铺必须来自 query_circle_context 的 recent_stores 或用户明确给出的店铺 ID。",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "投票标题，可选，默认“今天吃什么？”" },
          storeIds: {
            type: "array",
            items: { type: "string" },
            description: "候选店铺 ID，2-6 个"
          },
          deadlineHours: { type: "number", description: "截止小时数，1-168，默认 24" }
        },
        required: ["storeIds"]
      }
    }
  }
];

// ============ 限流（与 around 共用桶：搜索 20 次/分钟，逆地理 60 次/分钟） ============

const buckets = new Map();

const takeToken = (key, limit) => {
  const now = Date.now();
  const records = (buckets.get(key) || []).filter(time => now - time < 60 * 1000);
  if (records.length >= limit) {
    throw new BizError(BIZ.RATE_LIMITED, "地图搜索太频繁，请稍后再试");
  }
  records.push(now);
  buckets.set(key, records);
};

// ============ 数据裁剪 ============

const toNumber = value => {
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const normalizePoi = poi => {
  const [lng, lat] = String(poi?.location || "").split(",").map(Number);
  return {
    poiId: poi?.id || "",
    name: poi?.name || "",
    address: typeof poi?.address === "string" ? poi.address : "",
    lng: Number.isFinite(lng) ? Number(lng.toFixed(6)) : null,
    lat: Number.isFinite(lat) ? Number(lat.toFixed(6)) : null,
    distance: toNumber(poi?.distance),
    type: typeof poi?.type === "string" ? poi.type : "",
    tel: typeof poi?.tel === "string" ? poi.tel : "",
    cityName: poi?.cityname || "",
    district: poi?.adname || "",
    rating: poi?.biz_ext?.rating ?? "",
    cost: poi?.biz_ext?.cost ?? ""
  };
};

const normalizeRegeo = raw => {
  const formattedAddress = raw?.formatted_address || "";
  return {
    province: raw?.province || "",
    city: raw?.city || "",
    district: raw?.district || "",
    township: raw?.township || "",
    street: raw?.street || "",
    streetDetail: raw?.street || "",
    formattedAddress,
    adcode: raw?.adcode || ""
  };
};

// ============ 工具实现工厂 ============

/**
 * 创建本次请求专属的工具实现
 * @param {*} context { circleId, userId, sourceText, poiWhitelist, onAction }
 */
export function createToolImplementations(context) {
  const amapService = new AmapService();
  const aiActionService = new AiActionService();
  const circleMapDao = new CircleMapDao();
  const lightStoreDao = new LightStoreDao();
  const activityDao = new ActivityDao();
  const bindUserDao = new BindUserDao();
  const poiWhitelist = context.poiWhitelist;

  const rememberPoi = poi => {
    if (poi.lng === null || poi.lat === null) return;
    poiWhitelist.add(`${poi.lng.toFixed(4)},${poi.lat.toFixed(4)}`);
  };

  const assertCoordinateAllowed = (lng, lat) => {
    const key = `${Number(lng).toFixed(4)},${Number(lat).toFixed(4)}`;
    if (!poiWhitelist.has(key)) {
      throw new BizError(
        BIZ.VALIDATION,
        "该坐标不在本次搜索结果中，请先调用 search_poi 获取真实地点，不要编造坐标",
        { missing: ["lng", "lat"], reason: "coordinate_not_searched" }
      );
    }
  };

  const propose = async (type, payload) => {
    const action = await aiActionService.propose({
      circleId: context.circleId,
      userId: context.userId,
      type,
      payload,
      sourceText: context.sourceText
    });
    if (typeof context.onAction === "function") context.onAction(action);
    return {
      success: true,
      actionId: action.actionId,
      actionType: action.actionType,
      needConfirm: true,
      expireAt: action.expireAt,
      payload: action.payload,
      message: "已生成待确认卡片，已告知用户需要点击确认后才会写入"
    };
  };

  const toToolError = error => {
    if (error instanceof BizError) {
      return {
        success: false,
        message: error.message,
        missing: error.data?.missing || [],
        reason: error.data?.reason || ""
      };
    }
    return { success: false, message: error?.message || "工具执行失败" };
  };

  return {
    async query_circle_context(args = {}) {
      try {
        const scope = args.scope || "recent_points";
        if (scope === "recent_points") {
          const rows = await circleMapDao.getCircleMapPointsByCircleId(context.circleId);
          return {
            success: true,
            scope,
            list: rows.slice(0, 10).map(point => ({
              id: point.id,
              name: point.name || "",
              address: point.address || "",
              lng: toNumber(point.longitude),
              lat: toNumber(point.latitude),
              description: point.description || "",
              source: point.source || "user",
              createdAt: point.createdAt
            }))
          };
        }
        if (scope === "recent_stores") {
          const rows = await lightStoreDao.getRecentStoresByCircleId(context.circleId, 10);
          return { success: true, scope, list: rows };
        }
        if (scope === "recent_activities") {
          const rows = await activityDao.getActivityList(context.circleId);
          return {
            success: true,
            scope,
            list: rows.slice(0, 10).map(item => ({
              id: item.id,
              name: item.name || "",
              startTime: item.startTime,
              endTime: item.endTime,
              location: item.location || "",
              locationLngLat: item.locationLngLat || "",
              type: item.type || "",
              detail: item.detail || ""
            }))
          };
        }
        if (scope === "members") {
          const rows = await bindUserDao.getCircleUserList(context.circleId);
          return {
            success: true,
            scope,
            list: rows.slice(0, 50).map(item => ({
              userId: item.userId,
              nickname: item.nickname || item.username || "",
              role: item.role || "member"
            }))
          };
        }
        return { success: false, message: `不支持的 scope：${scope}` };
      } catch (error) {
        return toToolError(error);
      }
    },

    async search_poi(args = {}) {
      try {
        takeToken("amap:search", 20);
        const keyword = String(args.keyword || "").trim();
        const city = String(args.city || "").trim();
        const lng = toNumber(args.lng);
        const lat = toNumber(args.lat);
        const count = Math.min(Math.max(Number.parseInt(args.count, 10) || 10, 1), 20);
        const radius = Math.min(Math.max(Number.parseInt(args.radius, 10) || 3000, 500), 50000);

        if (lng !== null && lat !== null) {
          const response = await amapService.searchPlaceAround({
            keywords: keyword,
            location: `${lng},${lat}`,
            radius,
            offset: count
          });
          const list = (response?.pois || []).map(normalizePoi);
          list.forEach(rememberPoi);
          return { success: true, list, count: list.length };
        }

        if (!keyword && !city) {
          return {
            success: false,
            message: "请提供关键词或城市，或同时提供 lng/lat 做周边搜索",
            missing: ["keyword"]
          };
        }

        const response = await amapService.searchPlace({
          keywords: keyword || "美食",
          city: city || undefined,
          offset: count
        });
        const list = (response?.pois || []).map(normalizePoi);
        list.forEach(rememberPoi);
        return { success: true, list, count: list.length };
      } catch (error) {
        return toToolError(error);
      }
    },

    async regeo(args = {}) {
      try {
        takeToken("amap:regeo", 60);
        const lng = toNumber(args.lng);
        const lat = toNumber(args.lat);
        if (lng === null || lat === null) {
          return { success: false, message: "缺少经纬度", missing: ["lng", "lat"] };
        }
        const response = await amapService.reverseGeocode(`${lng},${lat}`);
        return {
          success: true,
          ...normalizeRegeo(amapService.normalizeReverseGeocode(response))
        };
      } catch (error) {
        return toToolError(error);
      }
    },

    async propose_create_map_point(args = {}) {
      try {
        assertCoordinateAllowed(args.lng, args.lat);
        return await propose("create_map_point", args);
      } catch (error) {
        return toToolError(error);
      }
    },

    async propose_save_store(args = {}) {
      try {
        assertCoordinateAllowed(args.lng, args.lat);
        return await propose("save_store", args);
      } catch (error) {
        return toToolError(error);
      }
    },

    async propose_create_activity(args = {}) {
      try {
        if (toNumber(args.lng) !== null && toNumber(args.lat) !== null) {
          assertCoordinateAllowed(args.lng, args.lat);
        }
        return await propose("create_activity", args);
      } catch (error) {
        return toToolError(error);
      }
    },

    async propose_create_food_vote(args = {}) {
      try {
        return await propose("create_food_vote", args);
      } catch (error) {
        return toToolError(error);
      }
    }
  };
}
