import BindUserService from "../services/bindUser.service.js";
import Response from "../configs/response.js";
import { isBizError } from "../configs/errors.js";

class BindUserController {
  constructor() {
    this.bindUserService = new BindUserService();
  }

  /**
   * 统一错误响应：业务异常按错误码返回，其余按 500
   * @param {*} res 响应对象
   * @param {*} error 错误对象
   */
  handleError(res, error) {
    if (isBizError(error)) {
      return new Response(res).fail(error.bizCode, error.message, error.data);
    }
    return new Response(res).error(error.message);
  }

  /**
   * 绑定用户
   * @param {*} req 请求
   * @param {*} res 响应
   * @returns
   */
  async bindUser(req, res) {
    const { userList, circleId } = req.body;
    const result = await this.bindUserService.bindUser({ userList, circleId });
    return new Response(res).success(result);
  }

  /**
   * 查询绑定用户列表 -- 只获取id相关信息
   * @param {*} req 请求
   * @param {*} res 响应
   * @returns
   */
  async getBindUserList(req, res) {
    const { circleId } = req.query;
    const result = await this.bindUserService.getBindUserList(circleId);
    return new Response(res).success(result);
  }

  /**
   * 查询圆子下的所有用户 -- 获取用户相关信息（圈子ID从请求头 x-circle-id 获取，挂载到 req.circleId）
   * @param {*} req 请求
   * @param {*} res 响应
   * @returns
   */
  async getCircleUserList(req, res) {
    const circleId =
      req.query.circleId || req.headers["x-circle-id"] || req.circleId;
    const result = await this.bindUserService.getCircleUserList(circleId);
    return new Response(res).success(result);
  }

  /**
   * 变更成员角色（D7-2，仅圈主）
   * @param {*} req 请求
   * @param {*} res 响应
   */
  async updateRole(req, res) {
    try {
      const circleId =
        req.body.circleId || req.headers["x-circle-id"] || req.circleId;
      const result = await this.bindUserService.updateRole({
        circleId,
        operatorId: req.user.id,
        userId: req.body.userId,
        role: req.body.role
      });
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }
  /**
   * 解绑用户
   * @param {*} req 请求
   * @param {*} res 响应
   * @returns
   */
  async userUnbindCircle(req, res) {
    const { id } = req.params;
    const result = await this.bindUserService.userUnbindCircle({ id });
    return new Response(res).success(result); 
  }
}

export default BindUserController;
