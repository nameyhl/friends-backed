import ActivityDao from "../dao/activity.dao.js";
import UserDao from "../dao/user.dao.js";

class ActicityService {
  constructor() {
    this.ActivityDao = new ActivityDao();
    this.UserDao = new UserDao();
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
    activity.id = new Date().getTime();
    activity.circleId = req.circleId;

    return await this.ActivityDao.create(activity);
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
            let userObj = await this.UserDao.findById(user);
            return userObj;
          })
        );

        // 合并用户信息
        activity.invitees = userObjList;
        return activity;
      })
    );

    return activityList;
  }
}

export default ActicityService;
