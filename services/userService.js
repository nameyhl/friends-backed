import UserModel from '../models/user.model.js';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

class UserService {
  constructor() {
    this.userModel = UserModel;
    this.saltRounds = 10;
  }

  async login(username, password) {
    const user = await this.userModel.getUser(username);
    if (!user) {
      throw new Error('用户名或密码错误');
    }
    // 验证密码是否匹配
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new Error('用户名或密码错误');
    }
    return user;
  }

  async register(user) {
    // 生成新的用户ID
    user.id = uuidv4();
    // 检查用户名是否存在
    const existingUser = await this.userModel.getUser(user.username);
    if (existingUser) {
      throw new Error('用户名已存在');
    }
    // 对密码进行加密
    const hashedPassword = await bcrypt.hash(user.password, this.saltRounds);
    user.password = hashedPassword;
    await this.userModel.createUser(user);
    return user;
  }
}

export default UserService;
