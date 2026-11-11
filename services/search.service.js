import SearchDao from "../dao/search.dao.js";
import { BizError, BIZ } from "../configs/errors.js";

const LIMIT_PER_GROUP = 50;

/**
 * 分组元信息，顺序即前端分组展示顺序
 */
const GROUP_META = [
  { key: "point", label: "地点" },
  { key: "photo", label: "照片" },
  { key: "store", label: "店铺" },
  { key: "activity", label: "活动" },
  { key: "member", label: "成员" },
];

/**
 * 数值字段转数字，空值返回 null
 * @param {*} value 原值
 * @returns {number|null} 数值
 */
function toNumberOrNull(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isNaN(number) ? null : number;
}

/**
 * 全局搜索服务（D9-1）
 */
class SearchService {
  constructor() {
    this.searchDao = new SearchDao();
  }

  /**
   * 搜索当前圈子内的地点、照片、店铺、活动、成员
   * @param {object} options 查询参数
   * @param {string} options.circleId 圈子ID
   * @param {string} options.userId 当前用户ID
   * @param {string} options.keyword 关键词
   * @returns {Promise<object>} 分组搜索结果
   */
  async search({ circleId, userId, keyword }) {
    const text = String(keyword ?? "").trim().slice(0, 50);
    if (!text) {
      throw new BizError(BIZ.VALIDATION, "请输入搜索关键词");
    }

    const options = {
      circleId,
      userId,
      keyword: text,
      limit: LIMIT_PER_GROUP,
    };
    const [points, photos, stores, activities, members] = await Promise.all([
      this.searchDao.searchPoints(options),
      this.searchDao.searchPhotos(options),
      this.searchDao.searchStores(options),
      this.searchDao.searchActivities(options),
      this.searchDao.searchMembers(options),
    ]);

    const groups = [
      this.buildGroup("point", points.map(row => this.toPointItem(row))),
      this.buildGroup("photo", photos.map(row => this.toPhotoItem(row))),
      this.buildGroup("store", stores.map(row => this.toStoreItem(row))),
      this.buildGroup("activity", activities.map(row => this.toActivityItem(row))),
      this.buildGroup("member", members.map(row => this.toMemberItem(row))),
    ];

    return {
      keyword: text,
      total: groups.reduce((sum, group) => sum + group.total, 0),
      groups,
    };
  }

  /**
   * 组装单个分组
   * @param {string} key 分组标识
   * @param {Array} list 分组结果
   * @returns {object} 分组对象
   */
  buildGroup(key, list) {
    const meta = GROUP_META.find(item => item.key === key);
    return {
      key,
      label: meta?.label || key,
      total: list.length,
      list,
    };
  }

  /**
   * 地点结果项
   * @param {object} row 数据库行
   * @returns {object} 前端可直接使用的结果项
   */
  toPointItem(row) {
    return {
      id: row.id,
      title: row.name || row.address || "未命名地点",
      subtitle: row.description || row.address || "",
      address: row.address || "",
      description: row.description || "",
      lng: toNumberOrNull(row.lng ?? row.longitude),
      lat: toNumberOrNull(row.lat ?? row.latitude),
      createdAt: row.createdAt,
    };
  }

  /**
   * 照片结果项
   * @param {object} row 数据库行
   * @returns {object} 前端可直接使用的结果项
   */
  toPhotoItem(row) {
    const pointTitle = row.pointName || row.pointAddress || "";
    return {
      id: row.id,
      title: row.description || pointTitle || "照片",
      subtitle: [row.pointName, row.pointAddress].filter(Boolean).join(" · "),
      path: row.path || "",
      thumbPath: row.thumbPath || row.path || "",
      circleMapId: row.circleMapId,
      createdAt: row.createdAt,
    };
  }

  /**
   * 店铺结果项
   * @param {object} row 数据库行
   * @returns {object} 前端可直接使用的结果项
   */
  toStoreItem(row) {
    return {
      id: row.id,
      title: row.name || "未命名店铺",
      subtitle: row.address || row.location || "",
      address: row.address || "",
      comment: row.comment || "",
      circleMapId: row.circleMapId,
      createdAt: row.createdAt,
    };
  }

  /**
   * 活动结果项
   * @param {object} row 数据库行
   * @returns {object} 前端可直接使用的结果项
   */
  toActivityItem(row) {
    return {
      id: row.id,
      title: row.name || "未命名活动",
      subtitle: row.location || "",
      startTime: row.startTime,
      endTime: row.endTime,
      type: row.type || "",
      cover: row.cover || "",
      createdAt: row.createdAt,
    };
  }

  /**
   * 成员结果项
   * @param {object} row 数据库行
   * @returns {object} 前端可直接使用的结果项
   */
  toMemberItem(row) {
    return {
      id: row.id,
      title: row.nickname || row.username || "成员",
      subtitle: row.username || "",
      username: row.username || "",
      nickname: row.nickname || "",
      avatar: row.avatar || "",
      createdAt: row.createdAt,
    };
  }
}

export default SearchService;
