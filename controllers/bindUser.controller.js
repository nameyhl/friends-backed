import BindUserService from "../services/bindUser.service.js";
import Response from "../configs/response.js";

class BindUserController {
  constructor() {
    this.bindUserService = new BindUserService();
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
    const result = await this.bindUserService.getCircleUserList(req.circleId);
    return new Response(res).success(result);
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
