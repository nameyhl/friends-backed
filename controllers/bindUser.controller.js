import BindUserService from "../services/bindUser.service.js";
import Response from "../configs/response.js";

class BindUserController {
  constructor() {
    this.bindUserService = new BindUserService();
  }

  async bindUser(req, res) {
    const { userList, circleId } = req.body;
    const result = await this.bindUserService.bindUser({ userList, circleId });
    return new Response(res).success(result);
  }

  async getBindUserList(req, res) {
    const { circleId } = req.query;
    const result = await this.bindUserService.getBindUserList(circleId);
    return new Response(res).success(result);
  }
}

export default BindUserController;
