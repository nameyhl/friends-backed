import ActivityDao from "../dao/activity.dao.js";
import UserDao from "../dao/user.dao.js";
import UserActivityDao from "../dao/userActivity.dao.js";
import ActivityPhotoDao from "../dao/activityPhoto.dao.js";
import FileDao from "../dao/file.dao.js";
import FileBlobDao from "../dao/fileBlob.dao.js";
import { buildStoredFileName } from "../configs/multer.config.js";
import CircleMapDao from "../dao/circleMap.dao.js";
import BindUserDao from "../dao/bindUser.dao.js";
import CircleAnnouncementDao from "../dao/circleAnnouncement.dao.js";
import CircleMapService from "./circleMap.service.js";
import BizError, { BIZ } from "../configs/errors.js";
import { isCircleAdmin } from "../utils/role.js";
import { normalizeDateTime, formatTime } from "../utils/index.js";
import { v4 as uuidv4 } from "uuid";

/** 每条圈子最多保留的公告数量（与 circle.service 保持一致） */
const MAX_ANNOUNCEMENTS = 3;

/**
 * 解析 "lng,lat" 字符串
 * @param {*} locationLngLat 经纬度字符串
 * @returns {{longitude: number, latitude: number}|null}
 */
function parseLngLat(locationLngLat) {
  if (!locationLngLat) return null;
  const [lngRaw, latRaw] = String(locationLngLat).split(",");
  const longitude = Number(lngRaw);
  const latitude = Number(latRaw);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  if (longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
    return null;
  }
  return { longitude, latitude };
}

class ActicityService {
  constructor() {
    this.ActivityDao = new ActivityDao();
    this.UserDao = new UserDao();
    this.UserActivityDao = new UserActivityDao();
    this.ActivityPhotoDao = new ActivityPhotoDao();
    this.FileDao = new FileDao();
    this.FileBlobDao = new FileBlobDao();
    this.CircleMapDao = new CircleMapDao();
    this.CircleMapService = new CircleMapService();
    this.BindUserDao = new BindUserDao();
    this.CircleAnnouncementDao = new CircleAnnouncementDao();
  }

  /**
   * 反解活动地址（写路径，失败降级为空地址 + geoStatus=0）
   * @param {*} coords 经纬度
   */
  async resolveActivityAddress(coords) {
    if (!coords) return { geoStatus: 0 };
    try {
      const fields = await this.CircleMapService.resolveAddressFields(
        coords.longitude,
        coords.latitude
      );
      return { ...fields, geoStatus: 1, geoRetry: 0, geoUpdatedAt: new Date() };
    } catch (error) {
      return { geoStatus: 0, geoRetry: 0, geoUpdatedAt: new Date() };
    }
  }

  /**
   * 过滤邀请人：只保留本圈成员（查询失败时降级为原样返回，不阻断创建）
   * @param {string} circleId 圈子ID
   * @param {Array} invitees 邀请人 userId 列表
   */
  async filterCircleMembers(circleId, invitees = []) {
    // 先剔除空值再转字符串，避免 null/undefined 变成 "null" 这样的假 userId
    const list = (Array.isArray(invitees) ? invitees : [])
      .filter(id => id !== undefined && id !== null && String(id).trim() !== "")
      .map(id => String(id).trim());
    if (!list.length) return [];
    try {
      const rows = await this.BindUserDao.getCircleUserList(circleId);
      const allowed = new Set((rows || []).map(row => String(row.userId)));
      if (!allowed.size) return list;
      const kept = list.filter(id => allowed.has(id));
      const dropped = list.filter(id => !allowed.has(id));
      if (dropped.length) {
        console.warn(
          `⚠️ 活动邀请人不在圈子内已剔除 circleId=${circleId} userIds=${dropped.join(",")}`
        );
      }
      return kept;
    } catch (error) {
      console.warn("⚠️ 邀请人圈子校验失败，跳过过滤:", error.message);
      return list;
    }
  }

  /**
   * 活动入图（D3-3）：一个活动一个点，重放不覆盖
   * @param {*} activity 活动数据
   * @param {*} connection 事务连接
   * @param {*} geo 事务外预取的地址字段（可选）
   */
  async ensureActivityPoint(activity, connection, geo = null) {
    const coords = parseLngLat(activity.locationLngLat);
    if (!coords) return null;
    const addressFields = geo || (await this.resolveActivityAddress(coords));
    const result = await this.CircleMapDao.ensureActivityPoint(
      {
        id: uuidv4(),
        circleId: activity.circleId,
        creator: activity.creator,
        name: activity.name,
        address: activity.location,
        longitude: coords.longitude,
        latitude: coords.latitude,
        sourceId: activity.id,
        ...addressFields,
      },
      connection
    );
    return result;
  }

  /**
   * 查询活动并校验圈子归属
   * @param {*} activityId 活动ID
   * @param {*} circleId 圈子ID
   * @returns 活动视图行
   */
  async getActivityOrThrow(activityId, circleId) {
    const rows = await this.ActivityDao.getActivityDetail({
      id: activityId,
      circleId,
    });
    if (!rows.length) throw new BizError(BIZ.ACTIVITY_NOT_FOUND);
    return rows[0];
  }

  /**
   * 校验活动成员（创建者或邀请人）
   * @param {*} activity 活动
   * @param {*} userId 用户ID
   */
  async assertActivityMember(activity, userId) {
    if (activity.creator === userId) return;
    const rows = await this.UserActivityDao.getActivityList(activity.id, userId);
    if (!rows.length) throw new BizError(BIZ.ROLE_NOT_ENOUGH);
  }

  /**
   * 活动详情（A19）
   * @param {*} activityId 活动ID
   * @param {*} circleId 圈子ID
   * @param {*} userId 当前用户ID
   * @param {*} role 当前用户在圈子的角色
   */
  async getActivityDetail(activityId, circleId, userId, role) {
    const activity = await this.getActivityOrThrow(activityId, circleId);

    const [inviteeRows, creator, photoCount, albumPreview, myRow, mapPointId] =
      await Promise.all([
        this.UserActivityDao.listInvitees(activity.id),
        this.UserDao.getUserById(activity.creator),
        this.ActivityPhotoDao.countPhotos(activity.id),
        this.ActivityPhotoDao.getAlbumPreview(activity.id, 6),
        this.UserActivityDao.getOne({ activityId: activity.id, userId }),
        this.CircleMapDao.findActivityPointId(activity.id),
      ]);

    const invitees = inviteeRows.map(row => ({
      userId: row.userId,
      userName: row.nickname || row.username || "",
      avatar: row.avatar || null,
      isCome: Number(row.isCome) || 0,
      isReading: Number(row.isReading) || 0,
    }));

    const coords = parseLngLat(activity.locationLngLat);

    return {
      ...activity,
      creatorName: creator?.nickname || creator?.username || activity.creator || "",
      creatorAvatar: creator?.avatar || null,
      invitees,
      photoCount,
      albumPreview: albumPreview.map(item => ({
        ...item,
        canDelete: item.userId === userId || isCircleAdmin(role) ? 1 : 0,
      })),
      mapPointId,
      pointId: mapPointId,
      lng: coords ? coords.longitude : null,
      lat: coords ? coords.latitude : null,
      isEnded: activity.endTime && new Date(activity.endTime) < new Date() ? 1 : 0,
      myIsReading: myRow ? Number(myRow.isReading) : 0,
      myIsCome: myRow ? Number(myRow.isCome) : 0,
    };
  }

  /**
   * 新增活动（事务内同时写活动、参与关系与地图点位）
   * @param {*} req
   */
  async addActivity(req) {
    const activity = req.body;

    // 补充参数
    if (activity.cover)
      activity.cover = activity.cover.replace(process.env.UPLOAD_DIR, "/file");
    activity.creator = req.user.id;
    activity.id = uuidv4();
    activity.circleId = req.circleId;

    // 解析邀请人列表（兼容数组和逗号分隔字符串）
    let invitees = Array.isArray(activity.invitees)
      ? activity.invitees
      : (activity.invitees || "").split(",").filter(Boolean);

    // 邀请人必须属于本圈：AI 链路模型可能编造 userId，手工链路也可能传脏数据
    invitees = await this.filterCircleMembers(activity.circleId, invitees);

    // 发起人默认就是参与人（否则自己看不到未读、也不能上传照片）
    const creatorId = String(activity.creator || req.user.id);
    invitees = [creatorId, ...invitees.filter(id => id !== creatorId)];

    // 将 invitees 转为逗号分隔字符串存储
    activity.invitees = invitees.join(",");

    // 地址反解在事务外执行，避免长时间占用连接
    const coords = parseLngLat(activity.locationLngLat);
    const geo = coords ? await this.resolveActivityAddress(coords) : null;

    await this.ActivityDao.transaction(async connection => {
      // 1. 先插入 activity 记录（父表）
      await this.ActivityDao.createWithConn(activity, connection);

      // 2. 再批量插入 user_activity 记录（子表）
      const userActivityPromises = invitees.map(userId => {
        const userActivity = {
          id: uuidv4(),
          userId,
          activityId: activity.id,
        };
        return this.UserActivityDao.createWithConn(userActivity, connection);
      });
      await Promise.all(userActivityPromises);

      // 3. 活动入图（D3-3），坐标缺失时不写点
      await this.ensureActivityPoint(activity, connection, geo);
    });

    return await this.getActivityDetail(
      activity.id,
      activity.circleId,
      activity.creator
    );
  }

  /**
   * 活动相册列表（A20）
   * @param {*} activityId 活动ID
   * @param {*} options { circleId, userId, query }
   */
  async getActivityPhotos(activityId, { circleId, userId, role, query = {} }) {
    const activity = await this.getActivityOrThrow(activityId, circleId);
    await this.assertActivityMember(activity, userId);

    const size = Math.min(Math.max(Number.parseInt(query.size, 10) || 20, 1), 50);
    let cursor = null;
    if (query.cursor) {
      try {
        cursor = JSON.parse(
          Buffer.from(query.cursor, "base64url").toString("utf8")
        );
      } catch {
        throw new BizError(BIZ.INVALID_CURSOR);
      }
      if (!cursor?.createdAt || !cursor?.id) {
        throw new BizError(BIZ.INVALID_CURSOR);
      }
    }

    const rows = await this.ActivityPhotoDao.listPhotos({
      activityId,
      cursor,
      size: size + 1,
    });
    const hasMore = rows.length > size;
    const pageRows = rows.slice(0, size);
    const list = pageRows.map(({ apCreatedAt, ...row }) => ({
      ...row,
      source: "activity",
      canDelete: row.userId === userId || isCircleAdmin(role) ? 1 : 0,
    }));
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow
        ? Buffer.from(
            JSON.stringify({
              createdAt: lastRow.apCreatedAt,
              id: lastRow.photoId,
            })
          ).toString("base64url")
        : null;

    return { list, hasMore, nextCursor };
  }

  /**
   * 保存图片二进制（事务内可用）
   * @param {*} path 公开路径 /file/...
   * @param {*} file multer 内存文件对象
   * @param {*} connection 事务连接
   */
  async saveImageBlob(path, file, connection = null) {
    if (!path || !file?.buffer) return;
    const sql = `INSERT INTO file_blobs (path, mimeType, size, data, createdAt)
      VALUES (?, ?, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE
        mimeType = VALUES(mimeType),
        size = VALUES(size),
        data = VALUES(data)`;
    await this.FileBlobDao.executeSql(
      sql,
      [path, file.mimetype, file.buffer.length, file.buffer],
      connection
    );
  }

  /**
   * 上传活动照片（A21）
   * @param {*} activityId 活动ID
   * @param {*} options { circleId, userId, files, body }
   */
  async addActivityPhoto(activityId, { circleId, userId, files, body }) {
    const activity = await this.getActivityOrThrow(activityId, circleId);
    await this.assertActivityMember(activity, userId);

    const file = files?.file?.[0];
    if (!file) throw new BizError(BIZ.VALIDATION, "未上传照片");
    const thumb = files?.thumb?.[0] || null;

    const mapPointId = await this.CircleMapDao.findActivityPointId(activityId);
    if (!mapPointId) throw new BizError(BIZ.ACTIVITY_POINT_MISSING);

    // 图片二进制落库：文件名用随机串，实例回收后依然可读
    const fileName = buildStoredFileName(file);
    const thumbName = thumb ? buildStoredFileName(thumb) : null;
    const filePath = `/file/activity/${activityId}/album/${fileName}`;
    const thumbPath = thumbName
      ? `/file/activity/${activityId}/album/${thumbName}`
      : null;

    const toInt = value => {
      const parsed = Number.parseInt(value, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    };

    const fileId = uuidv4();
    const photoId = uuidv4();
    const width = toInt(body?.width);
    const height = toInt(body?.height);
    const shotAt = normalizeDateTime(body?.createdAt);

    await this.FileDao.transaction(async connection => {
      await this.FileDao.createWithConn(
        {
          id: fileId,
          circleMapId: mapPointId,
          name: file.originalname,
          path: filePath,
          thumbPath,
          width,
          height,
          uploader: userId,
          ...(shotAt ? { createdAt: shotAt } : {}),
        },
        connection
      );

      await this.saveImageBlob(filePath, file, connection);
      if (thumbPath) {
        await this.saveImageBlob(thumbPath, thumb, connection);
      }

      await this.ActivityPhotoDao.createWithConn(
        {
          id: photoId,
          circleId,
          activityId,
          fileId,
          userId,
        },
        connection
      );
    });

    const photo = await this.ActivityPhotoDao.findPhotoDetail(photoId);
    const photoCount = await this.ActivityPhotoDao.countPhotos(activityId);
    return {
      photo: { ...photo, id: photo.photoId, canDelete: 1 },
      photoCount,
    };
  }

  /**
   * 删除活动照片（A22，物理删除关联；引用归零后逻辑删除文件）
   * @param {*} photoId 关联ID
   * @param {*} options { circleId, userId, role }
   */
  async removeActivityPhoto(photoId, { circleId, userId, role }) {
    const photo = await this.ActivityPhotoDao.findPhotoWithFile(photoId);
    if (!photo || photo.circleId !== circleId) {
      throw new BizError(BIZ.NOT_FOUND);
    }

    const canDelete = photo.userId === userId || isCircleAdmin(role);
    if (!canDelete) throw new BizError(BIZ.NOT_OWNER);

    await this.FileDao.transaction(async connection => {
      await this.ActivityPhotoDao.deleteByIdWithConn(photoId, connection);
      const refs = await this.ActivityPhotoDao.countByFileId(
        photo.fileId,
        connection
      );
      if (refs === 0) {
        await this.ActivityPhotoDao.softDeleteFile(photo.fileId, connection);
      }
    });

    return { photoCount: await this.ActivityPhotoDao.countPhotos(photo.activityId) };
  }

  /**
   * 获取活动列表
   * @param {*} circleId 圈子ID
   */
  async getActivityList(circleId) {
    let activityList = await this.ActivityDao.getActivityList(circleId);

    activityList = await Promise.all(
      activityList.map(async activity => {
        const inviteeIds = (activity.invitees || "").split(",").filter(Boolean);
        const userObjList = await Promise.all(
          inviteeIds.map(async user => {
            const userObj = await this.UserActivityDao.getActivityList(
              activity.id,
              user
            );
            return userObj[0];
          })
        );
        activity.invitees = userObjList;
        return activity;
      })
    );

    return activityList;
  }

  // 获取用户未读活动
  async getUnReadActivityList(params) {
    // 获取所有id
    const activityIds = await this.UserActivityDao.getUnReadActivityList(
      params
    );
    // 根据id获取到所有得活动名称
    const nameList = await Promise.all(
      activityIds.map(async item => {
        let activityParams = {
          id: item.activityId,
          circleId: params.circleId,
        };

        let activityDetail = await this.ActivityDao.getActivityDetail(
          activityParams,
          ["name"]
        );

        return activityDetail[0]?.name;
      })
    );
    return nameList;
  }

  /**
   * 已读活动
   * @param {*} activityId 活动ID
   * @param {*} userId 用户ID
   * @returns
   */
  async readActivity(activityId, userId) {
    return await this.UserActivityDao.readActivity(activityId, userId);
  }

  /**
   * 到达活动
   * @param {*} activityId 活动ID
   * @param {*} userId 用户ID
   * @returns
   */
  async arriveActivity(activityId, userId) {
    return await this.UserActivityDao.arriveActivity(activityId, userId);
  }

  /**
   * 报名参加（活动未取消、未结束时，圈内成员可自助加入）
   * @param {string} activityId 活动ID
   * @param {string} circleId 圈子ID
   * @param {string} userId 当前用户
   */
  async joinActivity(activityId, circleId, userId) {
    const activity = await this.getActivityOrThrow(activityId, circleId);
    if (activity.status === "cancelled") {
      throw new BizError(BIZ.VALIDATION, "活动已取消，无法报名");
    }
    if (activity.endTime && new Date(activity.endTime) < new Date()) {
      throw new BizError(BIZ.VALIDATION, "活动已结束，无法报名");
    }

    const exists = await this.UserActivityDao.getOne({ activityId, userId });
    if (!exists) {
      await this.ActivityDao.transaction(async connection => {
        await this.UserActivityDao.createWithConn(
          { id: uuidv4(), userId, activityId },
          connection
        );
        await this.ActivityDao.appendInvitee(activityId, userId, connection);
      });
    }

    return await this.getActivityDetail(activityId, circleId, userId);
  }

  /**
   * 取消活动（发起人或管理员），并在圈子里发一条公告
   * @param {string} activityId 活动ID
   * @param {*} options { circleId, userId, role, reason }
   */
  async cancelActivity(activityId, { circleId, userId, role, reason = "" }) {
    const activity = await this.getActivityOrThrow(activityId, circleId);
    if (activity.status === "cancelled") {
      throw new BizError(BIZ.DUPLICATE, "活动已取消");
    }
    if (activity.creator !== userId && !isCircleAdmin(role)) {
      throw new BizError(BIZ.ROLE_NOT_ENOUGH, "只有发起人或管理员可以取消活动");
    }

    let announcement = "";
    await this.ActivityDao.transaction(async connection => {
      const affected = await this.ActivityDao.markCancelled(activityId, circleId, connection);
      if (!affected) {
        throw new BizError(BIZ.DUPLICATE, "活动已取消");
      }
      // 活动取消后不再出现在圈子地图上：点位与活动同生命周期
      await this.CircleMapDao.softDeleteActivityPoint(activityId, connection);
      announcement = await this.createCancelAnnouncement(
        activity,
        userId,
        reason,
        connection
      );
    });

    const detail = await this.getActivityDetail(activityId, circleId, userId, role);
    return { ...detail, announcement };
  }

  /**
   * 删除活动（发起人或管理员）：活动、参与关系、地图点位一并逻辑删除
   * @param {string} activityId 活动ID
   * @param {*} options { circleId, userId, role }
   */
  async deleteActivity(activityId, { circleId, userId, role }) {
    const activity = await this.getActivityOrThrow(activityId, circleId);
    if (activity.creator !== userId && !isCircleAdmin(role)) {
      throw new BizError(BIZ.ROLE_NOT_ENOUGH, "只有发起人或管理员可以删除活动");
    }

    await this.ActivityDao.transaction(async connection => {
      const affected = await this.ActivityDao.softDeleteById(activityId, circleId, connection);
      if (!affected) {
        throw new BizError(BIZ.NOT_FOUND, "活动不存在");
      }
      await this.UserActivityDao.softDeleteByActivity(activityId, connection);
      await this.CircleMapDao.softDeleteActivityPoint(activityId, connection);
    });

    return { id: activityId, deleted: true };
  }

  /**
   * 取消活动时写入圈子公告
   * 公告条数有上限（3 条），达到上限时顶掉最旧的一条非置顶公告，避免取消公告被拒
   * @param {*} activity 活动
   * @param {string} operatorId 操作人
   * @param {string} reason 取消原因
   * @param {*} connection 事务连接
   */
  async createCancelAnnouncement(activity, operatorId, reason, connection) {
    const content = `活动「${activity.name}」已取消${
      reason ? `：${String(reason).trim().slice(0, 100)}` : ""
    }`;

    const active = await this.CircleAnnouncementDao.lockActiveByCircle(
      activity.circleId,
      connection
    );
    if (active.length >= MAX_ANNOUNCEMENTS) {
      const oldest = await this.CircleAnnouncementDao.findOldestReplaceable(
        activity.circleId,
        connection
      );
      if (oldest) {
        await this.CircleAnnouncementDao.softDelete(oldest, activity.circleId);
      }
    }

    const now = formatTime(new Date());
    await this.CircleAnnouncementDao.createAnnouncement(
      {
        id: uuidv4(),
        circleId: activity.circleId,
        creatorId: operatorId,
        content: content.slice(0, 500),
        pinned: 0,
        createdAt: now,
        updatedAt: now
      },
      connection
    );

    return content;
  }
}

export default ActicityService;
