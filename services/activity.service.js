import ActivityDao from "../dao/activity.dao.js";
import UserDao from "../dao/user.dao.js";
import UserActivityDao from "../dao/userActivity.dao.js";
import ActivityPhotoDao from "../dao/activityPhoto.dao.js";
import FileDao from "../dao/file.dao.js";
import CircleMapDao from "../dao/circleMap.dao.js";
import CircleMapService from "./circleMap.service.js";
import BizError, { BIZ } from "../configs/errors.js";
import { isCircleAdmin } from "../utils/role.js";
import { v4 as uuidv4 } from "uuid";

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
    this.CircleMapDao = new CircleMapDao();
    this.CircleMapService = new CircleMapService();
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
    const invitees = Array.isArray(activity.invitees)
      ? activity.invitees
      : (activity.invitees || "").split(",").filter(Boolean);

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

    // 用存储目录约定拼公开路径，避免 Windows 下 multer 返回反斜杠路径
    const toPublicPath = item =>
      item ? `/file/activity/${activityId}/album/${item.filename}` : null;
    const toInt = value => {
      const parsed = Number.parseInt(value, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    };

    const fileId = uuidv4();
    const photoId = uuidv4();
    const width = toInt(body?.width);
    const height = toInt(body?.height);

    await this.FileDao.transaction(async connection => {
      await this.FileDao.createWithConn(
        {
          id: fileId,
          circleMapId: mapPointId,
          name: file.originalname,
          path: toPublicPath(file),
          thumbPath: toPublicPath(thumb),
          width,
          height,
          uploader: userId,
        },
        connection
      );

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
}

export default ActicityService;
