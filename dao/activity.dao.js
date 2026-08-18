import BaseModel from "../models/base.model.js";

class ActivityModel extends BaseModel {
  constructor() {
    super("activity");
    this.viewName = "activity_view";
  }

  /**
   *
   * @param {*} circleId 圈子ID
   * @returns 活动列表
   */
  // 获取活动列表
  async getActivityList(circleId) {
    return await this.queryViewPaginate(this.viewName, {
      circleId
    });
  }
}

export default ActivityModel;
