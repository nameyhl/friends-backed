import ActivityDao from "../dao/activity.dao.js";
import UserDao from "../dao/user.dao.js";
import UserActivityDao from "../dao/userActivity.dao.js";
import { v4 as uuidv4 } from "uuid";

class ActicityService {
  constructor() {
    this.ActivityDao = new ActivityDao();
    this.UserDao = new UserDao();
    this.UserActivityDao = new UserActivityDao();
  }

  /**
   *
   * @param {*} req
   * @returns
   */
  // 新增活动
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

    return await this.ActivityDao.transaction(async connection => {
      // 1. 先插入 activity 记录（父表）
      // 外键约束要求：子表 user_activity.activityId 引用 activity.id，必须先有父表记录
      await this.ActivityDao.createWithConn(activity, connection);

      // 2. 再批量插入 user_activity 记录（子表）
      const userActivityPromises = invitees.map((userId, index) => {
        const userActivity = {
          id: uuidv4(),
          userId,
          activityId: activity.id
        };
        return this.UserActivityDao.createWithConn(userActivity, connection);
      });
      await Promise.all(userActivityPromises);

      return await this.ActivityDao.findById(activity.id);
    });
  }

  /**
   *
   * @param {*} req
   * @returns
   */
  // 获取活动列表
  async getActivityList(circleId) {
    let activityList = await this.ActivityDao.getActivityList(circleId);

    // 使用 Promise.all + map 替代 forEach，等待所有异步操作完成
    activityList = await Promise.all(
      activityList.map(async activity => {
        let userList = activity.invitees.split(",");

        // 内层也用 Promise.all + map 等待所有用户查询完成
        let userObjList = await Promise.all(
          userList.map(async user => {
            let userObj = await this.UserActivityDao.getActivityList(
              activity.id,
              user
            );

            return userObj[0];
          })
        );

        // 合并用户信息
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
    console.log(activityIds);
    // 根据id获取到所有得活动名称
    const nameList = await Promise.all(
      activityIds.map(async item => {
        let activityParams = {
          id: item.activityId,
          circleId: params.circleId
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
   * @param {*} circleId 圈子ID
   * @returns
   */
  async readActivity(activityId, userId) {
    return await this.UserActivityDao.readActivity(activityId, userId);
  }

  /**
   * 到达活动
   * @param {*} activityId 活动ID
   * @param {*} userId 用户ID
   * @param {*} circleId 圈子ID
   * @returns
   */
  async arriveActivity(activityId, userId) {
    return await this.UserActivityDao.arriveActivity(activityId, userId);
  }
}

export default ActicityService;
