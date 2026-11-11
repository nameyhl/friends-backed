import CircleModel from "../dao/circle.dao.js";
import CircleAnnouncementDao from "../dao/circleAnnouncement.dao.js";
import LoggerConfig from "../configs/logger.config.js";
import { v4 as uuidv4 } from "uuid";
import { formatTime } from "../utils/index.js";
import { deleteFilesByCircleMapId } from "../utils/file.js";
import { BizError } from "../configs/errors.js";
import { BIZ } from "../configs/bizCode.js";
import { isCircleAdmin } from "../utils/role.js";
const logger = new LoggerConfig();

const MAX_ANNOUNCEMENTS = 3;
const MAX_ANNOUNCEMENT_LENGTH = 500;

class CircleService {
  constructor() {
    this.circleModel = new CircleModel();
    this.circleAnnouncementDao = new CircleAnnouncementDao();
  }

  /**
   * 创建圈子
   * @param {*} circle 圈子对象
   * @returns 创建结果
   */
  async createCircle(circle) {
    try {
      circle.id = uuidv4();
      circle.createdAt = formatTime(new Date());
      circle.updatedAt = formatTime(new Date());

      return await this.circleModel.createCircle(circle);
    } catch (error) {
      throw error;
    }
  }

  /**
   * 查询所有圈子
   * @param {*} req 查询参数
   * @returns 圀子数组
   */
  async getAllCircles(req) {
    try {
      return await this.circleModel.getAllCircles(req);
    } catch (error) {
      throw error;
    }
  }

  /**
   * 删除圈子
   * @param {*} id 圈子id
   * @returns 删除结果
   */
  async deleteCircle(id) {
    try {
      const mapIds = await this.circleModel.deleteCircle(id);

      for (const mapId of mapIds) {
        try {
          await deleteFilesByCircleMapId(mapId);
        } catch (error) {
          logger.error(
            `删除地图文件失败，circleMapId: ${mapId}, error: ${error.message}`
          );
        }
      }

      return null;
    } catch (error) {
      throw error;
    }
  }
  /**
   * 通过userId获取用户绑定的圈子
   * @param {*} userId 用户id
   * @returns 用户绑定的圈子数组
   */
  async getCirclesByUserId(userId) {
    try {
      return await this.circleModel.getCirclesByUserId(userId);
    } catch (error) {
      throw error;
    }
  }

  async getBindUserList(circleId) {
    try {
      return await this.circleModel.getBindUserList(circleId);
    } catch (error) {
      throw error;
    }
  }

  /**
   * 解析用户在目标圈子的角色并校验成员身份
   * @param {*} circleId 圈子ID
   * @param {*} userId 用户ID
   * @returns { role }
   */
  async resolveMemberRole(circleId, userId) {
    const info = await this.circleModel.getCircleRole(circleId, userId);
    if (!info) throw new BizError(BIZ.CIRCLE_NOT_FOUND);
    if (!info.isMember) throw new BizError(BIZ.CIRCLE_NOT_MEMBER);
    return info.role;
  }

  /**
   * 公告列表（圈内任何成员可读）
   * @param {*} params { circleId, userId }
   */
  async getAnnouncementList({ circleId, userId }) {
    const role = await this.resolveMemberRole(circleId, userId);
    const list = await this.circleAnnouncementDao.listByCircle(circleId);
    return {
      list: list.map(item => ({
        id: item.id,
        circleId: item.circleId,
        creatorId: item.creatorId,
        creatorName: item.creatorName || item.creatorUsername || "",
        content: item.content,
        pinned: item.pinned,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt
      })),
      myRole: role,
      canManage: isCircleAdmin(role)
    };
  }

  /**
   * 发布公告（圈主/管理员，每圈最多 3 条）
   * @param {*} params { circleId, userId, content, pinned }
   */
  async createAnnouncement({ circleId, userId, content, pinned }) {
    const role = await this.resolveMemberRole(circleId, userId);
    if (!isCircleAdmin(role)) {
      throw new BizError(BIZ.ROLE_NOT_ENOUGH, "只有圈主或管理员可以发布公告");
    }

    const cleanContent = String(content || "").trim();
    if (
      !cleanContent ||
      cleanContent.length > MAX_ANNOUNCEMENT_LENGTH
    ) {
      throw new BizError(
        BIZ.VALIDATION,
        `公告内容需为 1-${MAX_ANNOUNCEMENT_LENGTH} 个字符`
      );
    }

    const id = uuidv4();
    const now = formatTime(new Date());
    const isPinned = pinned ? 1 : 0;

    await this.circleAnnouncementDao.transaction(async connection => {
      const activeList = await this.circleAnnouncementDao.lockActiveByCircle(
        circleId,
        connection
      );
      if (activeList.length >= MAX_ANNOUNCEMENTS) {
        throw new BizError(
          BIZ.DUPLICATE,
          `每个圈子最多 ${MAX_ANNOUNCEMENTS} 条公告，请先删除旧公告`
        );
      }
      if (isPinned) {
        await this.circleAnnouncementDao.unpinOthers(
          circleId,
          id,
          connection
        );
      }
      await this.circleAnnouncementDao.createAnnouncement(
        {
          id,
          circleId,
          creatorId: userId,
          content: cleanContent,
          pinned: isPinned,
          createdAt: now,
          updatedAt: now
        },
        connection
      );
    });

    return await this.circleAnnouncementDao.findAnnouncement(id, circleId);
  }

  /**
   * 删除公告（圈主/管理员）
   * @param {*} params { id, circleId, userId }
   */
  async deleteAnnouncement({ id, circleId, userId }) {
    const role = await this.resolveMemberRole(circleId, userId);
    if (!isCircleAdmin(role)) {
      throw new BizError(BIZ.ROLE_NOT_ENOUGH, "只有圈主或管理员可以删除公告");
    }

    const affectedRows = await this.circleAnnouncementDao.softDelete(
      id,
      circleId
    );
    if (!affectedRows) throw new BizError(BIZ.NOT_FOUND, "公告不存在");
    return null;
  }

  /**
   * 置顶/取消置顶（圈主/管理员，每圈最多 1 条置顶）
   * @param {*} params { id, circleId, userId, pinned }
   */
  async pinAnnouncement({ id, circleId, userId, pinned }) {
    const role = await this.resolveMemberRole(circleId, userId);
    if (!isCircleAdmin(role)) {
      throw new BizError(BIZ.ROLE_NOT_ENOUGH, "只有圈主或管理员可以置顶公告");
    }

    const announcement = await this.circleAnnouncementDao.findAnnouncement(
      id,
      circleId
    );
    if (!announcement) throw new BizError(BIZ.NOT_FOUND, "公告不存在");

    const isPinned = pinned ? 1 : 0;
    await this.circleAnnouncementDao.transaction(async connection => {
      if (isPinned) {
        await this.circleAnnouncementDao.unpinOthers(
          circleId,
          id,
          connection
        );
      }
      await this.circleAnnouncementDao.setPinned(
        id,
        circleId,
        isPinned,
        connection
      );
    });

    return await this.circleAnnouncementDao.findAnnouncement(id, circleId);
  }
}

export default CircleService;
