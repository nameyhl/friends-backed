import BindUserDao from "../dao/bindUser.dao.js";
import CircleModel from "../dao/circle.dao.js";
import { v4 as uuidv4 } from "uuid";
import { BizError } from "../configs/errors.js";
import { BIZ } from "../configs/bizCode.js";

class BindUserService {
  constructor() {
    this.bindUserDao = new BindUserDao();
    this.circleModel = new CircleModel();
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
    const list = await this.bindUserDao.getCircleUserList(circleId);
    // 圈主以 circle.creator 为准（R13），其余展示 user_circle.role
    return list.map(item => ({
      ...item,
      role:
        item.circleCreator && item.circleCreator === item.userId
          ? "owner"
          : item.role === "admin"
            ? "admin"
            : "member"
    }));
  }

  /**
   * 变更成员角色（D7-2，仅圈主可操作）
   * 中间件每次请求实时读库，角色变更无需重新登录即可生效
   * @param {*} params { circleId, operatorId, userId, role }
   */
  async updateRole({ circleId, operatorId, userId, role }) {
    if (!circleId) throw new BizError(BIZ.MISSING_CIRCLE_ID);
    if (!["admin", "member"].includes(role)) {
      throw new BizError(BIZ.VALIDATION, "角色只能是 admin 或 member");
    }

    const operator = await this.circleModel.getCircleRole(
      circleId,
      operatorId
    );
    if (!operator) throw new BizError(BIZ.CIRCLE_NOT_FOUND);
    if (!operator.isMember) throw new BizError(BIZ.CIRCLE_NOT_MEMBER);
    if (operator.role !== "owner") {
      throw new BizError(BIZ.ROLE_NOT_ENOUGH, "只有圈主可以变更成员角色");
    }

    const target = await this.circleModel.getCircleRole(circleId, userId);
    if (!target) throw new BizError(BIZ.CIRCLE_NOT_FOUND);
    if (!target.isMember) throw new BizError(BIZ.NOT_FOUND, "该成员不在圈子中");
    if (target.role === "owner") {
      throw new BizError(BIZ.VALIDATION, "圈主角色不可变更");
    }

    const member = await this.bindUserDao.getMember(circleId, userId);
    if (!member) throw new BizError(BIZ.NOT_FOUND, "该成员不在圈子中");

    await this.bindUserDao.updateRole(circleId, userId, role);
    return { circleId, userId, role };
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
