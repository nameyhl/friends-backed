import { v4 as uuidv4 } from "uuid";
import AiActionDao from "../dao/aiAction.dao.js";
import BizError, { BIZ } from "../configs/errors.js";
import { formatTime } from "../utils/index.js";

const EXPIRE_MS = 10 * 60 * 1000;
const PAYLOAD_MAX_CHARS = 4000;

const isBlank = value =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "");

const isCoordinate = (value, min, max) => {
  const num = Number(value);
  return Number.isFinite(num) && num >= min && num <= max;
};

const isTimeText = value => {
  if (isBlank(value)) return false;
  const time = new Date(value);
  return !Number.isNaN(time.getTime());
};

/**
 * 各动作的必填校验与字段归一化
 * 说明：坐标缺失必须由助手追问，禁止编造坐标落库
 */
const ACTION_RULES = {
  create_map_point: {
    required: ["lng", "lat", "address"],
    normalize(payload) {
      const name = isBlank(payload.name) ? "" : String(payload.name).trim();
      const address = String(payload.address || "").trim();
      if (!isCoordinate(payload.lng, -180, 180) || !isCoordinate(payload.lat, -90, 90)) {
        return { missing: ["lng", "lat"] };
      }
      return {
        error: address ? null : "地址不能为空",
        value: {
          name,
          address,
          lng: Number(payload.lng),
          lat: Number(payload.lat),
          description: isBlank(payload.description)
            ? ""
            : String(payload.description).trim().slice(0, 200)
        }
      };
    }
  },
  save_store: {
    required: ["name", "address", "lng", "lat"],
    normalize(payload) {
      const missing = [];
      if (isBlank(payload.name)) missing.push("name");
      if (isBlank(payload.address)) missing.push("address");
      if (!isCoordinate(payload.lng, -180, 180)) missing.push("lng");
      if (!isCoordinate(payload.lat, -90, 90)) missing.push("lat");
      if (missing.length) return { missing };
      return {
        error: null,
        value: {
          name: String(payload.name).trim().slice(0, 60),
          address: String(payload.address).trim().slice(0, 200),
          lng: Number(payload.lng),
          lat: Number(payload.lat),
          tags: isBlank(payload.tags) ? "" : String(payload.tags).trim().slice(0, 100),
          comment: isBlank(payload.comment)
            ? ""
            : String(payload.comment).trim().slice(0, 300)
        }
      };
    }
  },
  create_activity: {
    required: ["name", "startTime", "endTime", "location"],
    normalize(payload) {
      const missing = [];
      if (isBlank(payload.name)) missing.push("name");
      if (!isTimeText(payload.startTime)) missing.push("startTime");
      if (!isTimeText(payload.endTime)) missing.push("endTime");
      if (isBlank(payload.location)) missing.push("location");
      if (missing.length) return { missing };
      const hasLng = isCoordinate(payload.lng, -180, 180);
      const hasLat = isCoordinate(payload.lat, -90, 90);
      if (hasLng !== hasLat) {
        return { missing: hasLng ? ["lat"] : ["lng"] };
      }
      const inviteeIds = Array.isArray(payload.inviteeIds)
        ? payload.inviteeIds.filter(id => !isBlank(id)).map(id => String(id)).slice(0, 50)
        : [];
      return {
        error: null,
        value: {
          name: String(payload.name).trim().slice(0, 60),
          startTime: String(payload.startTime).trim(),
          endTime: String(payload.endTime).trim(),
          location: String(payload.location).trim().slice(0, 100),
          lng: hasLng ? Number(payload.lng) : null,
          lat: hasLat ? Number(payload.lat) : null,
          type: isBlank(payload.type) ? "聚会" : String(payload.type).trim().slice(0, 20),
          inviteeIds,
          detail: isBlank(payload.detail) ? "" : String(payload.detail).trim().slice(0, 500)
        }
      };
    }
  },
  create_food_vote: {
    required: ["storeIds"],
    normalize(payload) {
      const storeIds = Array.isArray(payload.storeIds)
        ? payload.storeIds.filter(id => !isBlank(id)).map(id => String(id))
        : [];
      if (storeIds.length < 2 || storeIds.length > 6) {
        return {
          error: "候选店铺需要 2-6 个",
          missing: storeIds.length ? [] : ["storeIds"]
        };
      }
      const hours = Number.parseInt(payload.deadlineHours, 10);
      const deadlineHours = Number.isFinite(hours)
        ? Math.min(Math.max(hours, 1), 168)
        : 24;
      return {
        error: null,
        value: {
          title: isBlank(payload.title)
            ? "今天吃什么？"
            : String(payload.title).trim().slice(0, 60),
          storeIds,
          deadlineHours
        }
      };
    }
  }
};

const parsePayload = action => {
  if (!action) return null;
  if (typeof action.payload === "string") {
    try {
      return JSON.parse(action.payload);
    } catch (error) {
      return {};
    }
  }
  return action.payload || {};
};

/**
 * 助手待确认操作：提议（只写 ai_action）→ 用户确认（既有创建接口落库）→ 可主动取消
 */
class AiActionService {
  constructor() {
    this.aiActionDao = new AiActionDao();
  }

  /**
   * 提议一个待确认操作：校验必填，字段缺失不写库
   * @param {*} params { circleId, userId, type, payload, sourceText }
   */
  async propose({ circleId, userId, type, payload, sourceText }) {
    const rule = ACTION_RULES[type];
    if (!rule) throw new BizError(BIZ.VALIDATION, `不支持的操作类型：${type}`);

    const result = rule.normalize(payload || {});
    if (result.missing?.length) {
      throw new BizError(BIZ.VALIDATION, `缺少必填字段：${result.missing.join("、")}`, {
        type,
        missing: result.missing
      });
    }
    if (result.error) {
      throw new BizError(BIZ.VALIDATION, result.error, { type, missing: [] });
    }

    const value = result.value;
    if (JSON.stringify(value).length > PAYLOAD_MAX_CHARS) {
      throw new BizError(BIZ.VALIDATION, "操作内容过长，请精简后再试");
    }

    const id = uuidv4();
    const expireAt = formatTime(new Date(Date.now() + EXPIRE_MS));
    await this.aiActionDao.createAction({
      id,
      circleId,
      userId,
      type,
      payload: value,
      sourceText: isBlank(sourceText) ? null : String(sourceText).slice(0, 500),
      status: "pending",
      expireAt
    });

    return {
      actionId: id,
      actionType: type,
      payload: value,
      needConfirm: true,
      expireAt
    };
  }

  /**
   * 确认为本人、同圈子、pending 且未过期的指定类型操作
   * @param {*} params { id, userId, circleId, type }
   * @returns 操作记录（含 payload 对象），未带 id 时返回 null
   */
  async assertConfirmable({ id, userId, circleId, type }) {
    if (!id) return null;
    await this.aiActionDao.expirePending();
    const action = await this.aiActionDao.findOwnAction(id, userId, circleId);
    if (!action) {
      throw new BizError(BIZ.NOT_FOUND, "待确认操作不存在或已失效");
    }
    if (action.status === "expired") {
      throw new BizError(BIZ.VALIDATION, "操作已过期，请重新发起");
    }
    if (action.status !== "pending") {
      throw new BizError(BIZ.VALIDATION, "该操作已处理，请勿重复提交");
    }
    if (type && action.type !== type) {
      throw new BizError(BIZ.VALIDATION, "操作类型不匹配");
    }
    return { ...action, payload: parsePayload(action) };
  }

  /**
   * 确认落库后回写状态
   * @param {*} params { id, userId, circleId, entityId }
   */
  async confirm({ id, userId, circleId, entityId }) {
    const action = await this.assertConfirmable({ id, userId, circleId });
    await this.aiActionDao.updateStatus(action.id, "confirmed", entityId || null);
    return { actionId: action.id, status: "confirmed", entityId: entityId || null };
  }

  /**
   * 用户主动取消（幂等：重复取消返回成功）
   * @param {*} params { id, userId, circleId }
   */
  async cancel({ id, userId, circleId }) {
    await this.aiActionDao.expirePending();
    const action = await this.aiActionDao.findOwnAction(id, userId, circleId);
    if (!action) {
      throw new BizError(BIZ.NOT_FOUND, "待确认操作不存在或已失效");
    }
    if (action.status === "cancelled") return { actionId: id, status: "cancelled" };
    if (action.status === "expired") {
      throw new BizError(BIZ.VALIDATION, "操作已过期，请重新发起");
    }
    if (action.status !== "pending") {
      throw new BizError(BIZ.VALIDATION, "该操作已处理，无法取消");
    }
    await this.aiActionDao.updateStatus(id, "cancelled");
    return { actionId: id, status: "cancelled" };
  }
}

export default AiActionService;
