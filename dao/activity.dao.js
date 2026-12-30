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
   * 标记活动为已取消（状态守卫：只有 normal 才能取消，天然防重复）
   * @param {*} id 活动id
   * @param {*} circleId 圈子id
   * @param {*} connection 事务连接
   * @returns 影响行数
   */
  async markCancelled(id, circleId, connection = null) {
    const sql = `UPDATE ${this.tableName}
      SET status = 'cancelled', canceledAt = NOW(), updatedAt = NOW()
      WHERE id = ? AND circleId = ? AND status = 'normal' AND isDelete = 0`;
    const result = await this.executeSql(sql, [id, circleId], connection);
    return result?.affectedRows ?? 0;
  }

  /**
   * 追加一个参与人到 invitees 冗余串（报名）
   * @param {*} id 活动id
   * @param {*} userId 报名人
   * @param {*} connection 事务连接
   */
  async appendInvitee(id, userId, connection = null) {
    const sql = `UPDATE ${this.tableName}
      SET invitees = CASE
            WHEN invitees IS NULL OR invitees = '' THEN ?
            ELSE CONCAT(invitees, ',', ?)
          END,
          updatedAt = NOW()
      WHERE id = ? AND isDelete = 0
        AND (invitees IS NULL OR invitees = '' OR FIND_IN_SET(?, invitees) = 0)`;
    return await this.executeSql(sql, [userId, userId, id, userId], connection);
  }

  /**
   * 逻辑删除活动
   * @param {*} id 活动id
   * @param {*} circleId 圈子id
   * @param {*} connection 事务连接
   * @returns 影响行数
   */
  async softDeleteById(id, circleId, connection = null) {
    const sql = `UPDATE ${this.tableName}
      SET isDelete = 1, updatedAt = NOW()
      WHERE id = ? AND circleId = ? AND isDelete = 0`;
    const result = await this.executeSql(sql, [id, circleId], connection);
    return result?.affectedRows ?? 0;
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
