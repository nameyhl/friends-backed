import { v4 as uuidv4 } from "uuid";
import AiClarifyDao from "../dao/aiClarify.dao.js";
import BizError, { BIZ } from "../configs/errors.js";
import { formatTime } from "../utils/index.js";

/** 问题有效期：30 分钟 */
export const CLARIFY_TTL_MS = 30 * 60 * 1000;
/** 一次最多问 4 个字段 */
export const MAX_FIELDS = 4;

const FIELD_TYPES = ["text", "number", "datetime", "select", "multi_select", "member_select"];

const isBlank = value =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

/**
 * 归一化模型给出的问题字段：丢掉非法项、补齐默认值、限制数量
 * @param {Array} fields 模型传入的字段定义
 */
export function normalizeFields(fields = []) {
  if (!Array.isArray(fields)) return [];
  return fields
    .filter(item => item && !isBlank(item.key) && !isBlank(item.label))
    .filter(item => FIELD_TYPES.includes(item.type))
    .slice(0, MAX_FIELDS)
    .map(item => {
      const options = Array.isArray(item.options)
        ? item.options
            .filter(opt => opt && !isBlank(opt.value))
            .slice(0, 20)
            .map(opt => ({
              value: String(opt.value),
              label: isBlank(opt.label) ? String(opt.value) : String(opt.label).slice(0, 60),
              hint: isBlank(opt.hint) ? "" : String(opt.hint).slice(0, 80)
            }))
        : [];
      return {
        key: String(item.key).slice(0, 40),
        label: String(item.label).slice(0, 40),
        type: item.type,
        required: item.required !== false,
        placeholder: isBlank(item.placeholder) ? "" : String(item.placeholder).slice(0, 60),
        options
      };
    });
}

/**
 * 校验用户答案：必填项不能为空、选项值必须来自给出的 options
 * @param {Array} fields 字段定义
 * @param {*} answers 用户答案
 * @param {boolean} skip 是否跳过
 */
export function validateAnswers(fields = [], answers = {}, skip = false) {
  if (skip) return {};
  const source = answers && typeof answers === "object" ? answers : {};
  const result = {};

  for (const field of fields) {
    const raw = source[field.key];
    const empty =
      isBlank(raw) || (Array.isArray(raw) && raw.filter(item => !isBlank(item)).length === 0);
    if (empty) {
      if (field.required) {
        throw new BizError(BIZ.VALIDATION, `请填写「${field.label}」`, {
          missing: [field.key]
        });
      }
      continue;
    }

    if (field.type === "multi_select") {
      const values = (Array.isArray(raw) ? raw : [raw]).map(String);
      result[field.key] = field.options.length
        ? values.filter(value => field.options.some(opt => opt.value === value))
        : values;
      continue;
    }

    const value = Array.isArray(raw) ? String(raw[0]) : String(raw);
    if ((field.type === "select" || field.type === "member_select") && field.options.length) {
      if (!field.options.some(opt => opt.value === value)) {
        throw new BizError(BIZ.VALIDATION, `「${field.label}」的选项无效，请重新选择`, {
          missing: [field.key]
        });
      }
    }
    result[field.key] = value;
  }

  return result;
}

/**
 * 助手追问：创建待回答问题
 */
class AiClarifyService {
  constructor() {
    this.dao = new AiClarifyDao();
  }

  /**
   * 创建一条追问
   * @param {*} params { sessionId, circleId, userId, question, fields, meta, ttlMs }
   */
  async create({ sessionId, circleId, userId, question, fields, meta = null, ttlMs = CLARIFY_TTL_MS }) {
    if (isBlank(question)) {
      throw new BizError(BIZ.VALIDATION, "追问缺少问题描述");
    }
    const normalizedFields = normalizeFields(fields);
    if (normalizedFields.length === 0) {
      throw new BizError(BIZ.VALIDATION, "追问缺少有效的字段定义");
    }

    const id = uuidv4();
    const expireAt = formatTime(new Date(Date.now() + ttlMs));
    await this.dao.createClarify({
      id,
      sessionId,
      circleId,
      userId,
      question: String(question).trim().slice(0, 300),
      fields: normalizedFields,
      meta,
      status: "pending",
      expireAt
    });

    return {
      clarifyId: id,
      sessionId,
      question: String(question).trim().slice(0, 300),
      fields: normalizedFields,
      expireAt
    };
  }

  async findById(id) {
    return await this.dao.findById(id);
  }

  async findPendingBySession(sessionId) {
    return await this.dao.findPendingBySession(sessionId);
  }

  async markAnswered(id, sessionId, answers, connection = null) {
    return await this.dao.markAnswered(id, sessionId, answers, connection);
  }

  async markSkipped(id, sessionId, connection = null) {
    return await this.dao.markSkipped(id, sessionId, connection);
  }

  /**
   * 清理过期问题（定时任务调用）
   */
  async expireOutdated() {
    return await this.dao.expireOutdated();
  }
}

export { FIELD_TYPES };
export default AiClarifyService;
