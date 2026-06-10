import UserService from '../services/userService.js';
import Response from '../configs/resopnse.js';

class UserController {
  constructor() {
    this.userService = new UserService();
  }

  async login(req, res) {
    try {
      const user = await this.userService.login(req.body.username, req.body.password);
      new Response(res).success({ user });
    } catch (error) {
      new Response(res).error(error.message);
    }
  }

  async register(req, res) {
    try {
      console.log(req.body);
      const user = await this.userService.register(req.body);
      new Response(res).success({ user });
    } catch (error) {
      new Response(res).error(error.message);
    }
  }
}
export default UserController;
