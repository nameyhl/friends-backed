import BindUserDao from "../dao/bindUser.dao.js";
import { v4 as uuidv4 } from "uuid";

class BindUserService {
  constructor() {
    this.bindUserDao = new BindUserDao();
  }

  /**
   * 绑定用户
   * @param {*} data 绑定用户数据
   * @returns 绑定结果
   */
  async bindUser(data) {
    try {
      data.id = uuidv4();
      let bindList = data.userList.map(item => ({
        circleId: data.circleId,
        userId: item
      }));

      // 先找到绑定的用户
      let bindUserList = await this.bindUserDao.getBindUserList(data.circleId);

      // 1、传入的参数中，不在查询出来的结果中
      let neddBindList = bindList.filter(
        item => !bindUserList.some(bindItem => bindItem.userId === item.userId)
      );
      neddBindList.forEach(async item => {
        // 1、查询已删除的记录
        let deletedBindUser = await this.bindUserDao.getBindUserDeleted(
          item.circleId,
          item.userId
        );
        if (deletedBindUser.length > 0) {
          // 2、更新isDelete为0
          await this.bindUserDao.recoverIsDelete(deletedBindUser[0].id);
        } else {
          // 3、不存在已删除的记录，直接插入
          await this.bindUserDao.bindUser({
            id: uuidv4(),
            circleId: item.circleId,
            userId: item.userId
          });
        }
      });

      // 2、不在传入的参数中，在查询出来的结果中
      let unBindList = bindUserList.filter(
        item => !bindList.some(bindItem => bindItem.userId === item.userId)
      );

      unBindList.forEach(async item => {
        // 解绑记录
        await this.bindUserDao.unBindUser(item.id);
      });

      return null;
    } catch (error) {
      return error;
    }
  }

  /**
   * 查询绑定用户列表 -- 只获取id相关信息
   * @param {*} circleId 圆子ID
   * @returns 查询结果
   */
  async getBindUserList(circleId) {
    return await this.bindUserDao.getBindUserList(circleId);
  }

  /**
   * 查询圆子下的所有用户 -- 获取用户相关信息
   * @param {*} circleId 圆子ID
   * @returns 查询结果
   */
  async getCircleUserList(circleId) {
    return await this.bindUserDao.getCircleUserList(circleId);
  }
  /**
   * 解绑用户
   * @param {*} data 解绑用户数据
   * @returns 解绑结果
   */
  async userUnbindCircle(data) {
    return await this.bindUserDao.userUnbindCircle(data);
  }
}

export default BindUserService;
