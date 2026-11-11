import BaseModel from "../models/base.model.js";

class ActivityModel extends BaseModel {
  constructor() {
    super("activity");
    this.viewName = "activity_view";
  }

  /**
   * 事务内创建活动（供 addActivity 使用，不查回）
   * @param {*} data 活动数据
   * @param {*} connection 事务连接
   */
  async createWithConn(data, connection) {
    const { sql, values } = this.createSql(data);
    return await this.executeSql(sql, values, connection);
  }

  /**
   * 查询活动详情
   * @param {*} params 查询条件（id、circleId）
   * @param {*} needParams 需要的字段，默认全部
   */
  async getActivityDetail(params, needParams = ["*"]) {
    return await this.queryViewParams(this.viewName, params, needParams);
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
