import BaseModel from "../models/base.model.js";

class ActivityModel extends BaseModel {
  constructor() {
    super("user_activity");
    this.viewName = "user_activity_view";
  }

  /**
   * 事务内创建参与关系（供 addActivity 使用）
   * @param {*} data 参与关系数据
   * @param {*} connection 事务连接
   */
  async createWithConn(data, connection) {
    const { sql, values } = this.createSql(data);
    return await this.executeSql(sql, values, connection);
  }

  /**
   * 逻辑删除某活动的全部参与关系（删除活动时联动）
   * @param {*} activityId 活动id
   * @param {*} connection 事务连接
   */
  async softDeleteByActivity(activityId, connection = null) {
    const sql = `UPDATE ${this.tableName}
      SET isDelete = 1, updatedAt = NOW()
      WHERE activityId = ? AND isDelete = 0`;
    return await this.executeSql(sql, [activityId], connection);
  }

  /**
   * 查询某活动下某个参与人的信息（用于活动列表的邀请人展示）
   * @param {*} activityId 活动ID
   * @param {*} userId 用户ID
   */
  async getActivityList(activityId, userId) {
    return await this.queryViewParams(this.viewName, { activityId, userId }, [
      "userId",
      "nickname",
      "username",
      "avatar",
      "isCome",
      "isReading"
    ]);
  }

  /**
   * 查询某活动的全部参与人（A19 一次查全，避免 N+1）
   * @param {*} activityId 活动ID
   */
  async listInvitees(activityId) {
    const sql = `SELECT userId, nickname, username, avatar, isCome, isReading
      FROM ${this.viewName}
      WHERE activityId = ? AND isDelete = 0
      ORDER BY createdAt ASC`;
    return await this.querySql(sql, [activityId]);
  }

  /**
   * 查询当前用户在某圈子的未读活动
   * @param {*} params { userId, circleId }
   */
  async getUnReadActivityList(params) {
    return await this.queryViewParams(
      this.viewName,
      {
        userId: params.userId,
        circleId: params.circleId,
        isReading: 0
      },
      ["activityId"]
    );
  }

  /**
   * 标记活动已读
   * @param {*} activityId 活动ID
   * @param {*} userId 用户ID
   */
  async readActivity(activityId, userId) {
    await this.executeSql(
      `UPDATE ${this.tableName} SET isReading = 1, updatedAt = NOW() WHERE activityId = ? AND userId = ? AND isDelete = 0`,
      [activityId, userId]
    );
    return await this.getOne({ activityId, userId });
  }

  /**
   * 标记活动已到达
   * @param {*} activityId 活动ID
   * @param {*} userId 用户ID
   */
  async arriveActivity(activityId, userId) {
    await this.executeSql(
      `UPDATE ${this.tableName} SET isCome = 1, updatedAt = NOW() WHERE activityId = ? AND userId = ? AND isDelete = 0`,
      [activityId, userId]
    );
    return await this.getOne({ activityId, userId });
  }
}

export default ActivityModel;
