import BaseModel from "../models/base.model.js";

class BindUserDao extends BaseModel {
  constructor() {
    super("user_circle");
  }

  async bindUser(data) {
    return await this.create(data);
  }

  /**
   * 查询已删除的记录-更具userId和circleId
   * @param {*} circleId 圆子ID
   * @param {*} userId 用户ID
   * @returns 查询结果
   */
  async getBindUserDeleted(circleId, userId) {
    return await this.findByParamsDeleted({ circleId, userId });
  }

  /**
   * 查询列表
   * @param {*} circleId 圆子ID
   * @param {*} userId 用户ID
   * @returns 查询结果
   */
  async getBindUser(circleId, userId) {
    return await this.findByParams({ circleId, userId });
  }

  /**
   * 查询圆子下的所有用户 -- 获取用户相关信息
   * @param {*} circleId 圆子ID
   * @returns 查询结果
   */
  async getCircleUserList(circleId) {
    return await this.queryView("user_circle_view", { circleId });
  }

  async getBindUserList(circleId) {
    return await this.findByParams({ circleId });
  }

  /**
   * 查询成员绑定记录（含角色）
   * @param {*} circleId 圈子ID
   * @param {*} userId 用户ID
   */
  async getMember(circleId, userId) {
    const sql = `SELECT * FROM ${this.tableName}
      WHERE circleId = ? AND userId = ? AND isDelete = 0`;
    const rows = await this.querySql(sql, [circleId, userId]);
    return rows[0] || null;
  }

  /**
   * 更新成员角色（admin/member）
   * @param {*} circleId 圈子ID
   * @param {*} userId 用户ID
   * @param {*} role 角色
   */
  async updateRole(circleId, userId, role) {
    const sql = `UPDATE ${this.tableName} SET role = ?
      WHERE circleId = ? AND userId = ? AND isDelete = 0`;
    return await this.executeSql(sql, [role, circleId, userId]);
  }

  /**
   * 修改表的isDelete字段
   * @param {*} id 记录ID
   * @param {*} data 更新数据
   * @returns 更新结果
   */
  async recoverIsDelete(id) {
    return await this.updateIsDelete(id);
  }

  /**
   * 删除记录
   * @param {*} id 记录ID
   * @returns 删除结果
   */
  async unBindUser(id) {
    return await this.delete({id});
  }

  async unBindByCircleId(circleId, connection = null) {
    const sql = `UPDATE ${this.tableName} SET isDelete = 1 WHERE circleId = ?`;
    return await this.executeSql(sql, [circleId], connection);
  }

  /**
   * 解绑用户
   * @param {*} data 解绑用户数据
   * @returns 解绑结果
   */
  async userUnbindCircle(data) {
    return await this.delete(data);
  }
}

export default BindUserDao;
