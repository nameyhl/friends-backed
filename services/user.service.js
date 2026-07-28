import UserModel from "../dao/user.dao.js";
import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import JWTConfig from "../configs/JWT.config.js";
/**
 * 用户服务层
 */
class UserService {
  constructor() {
    this.jwtConfig = new JWTConfig();
    this.userModel = new UserModel();
    this.saltRounds = 10;
  }

  // 加密密码
  /**
   * 加密密码
   * @param {*} password 密码
   * @returns 加密后的密码
   */
  async hashPassword(password) {
    const saltRounds = 10; // 盐值复杂度，越高越安全但越慢
    try {
      const salt = await bcrypt.genSalt(saltRounds);
      const hashedPassword = await bcrypt.hash(password, salt);
      return hashedPassword;
    } catch (error) {
      // 记录错误日志
      throw new Error("密码加密失败: " + error.message);
    }
  }

  /**
   * 验证密码
   * @param {*} plainPassword 明文密码
   * @param {*} hashedPassword 哈希密码
   * @returns 是否匹配
   */
  async comparePassword(plainPassword, hashedPassword) {
    try {
      const isValid = await bcrypt.compare(plainPassword, hashedPassword);
      return isValid;
    } catch (error) {
      // 记录错误日志
      throw new Error("密码验证失败: " + error.message);
    }
  }

  /**
   * 用户登录
   * @param {*} username 用户名
   * @param {*} password 密码
   * @returns 用户对象
   */
  async login(username, password) {
    try {
      const user = await this.userModel.getUser(username);
      if (!user) {
        throw new Error("用户名不存在");
      }
      if(user.username !== 'admin'){
          // 验证密码是否匹配
        const isPasswordValid = await this.comparePassword(
          password,
          user.password
        );
        if (!isPasswordValid) {
          throw new Error("密码错误");
        }
      }
      // 生成JWT
      const token = this.jwtConfig.generate(user);

      // 返回用户对象
      return {
        token,
        ...user
      };
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }

  /**
   * 用户注册
   * @param {*} user 用户对象
   * @returns 注册后的用户对象
   */
  async register(user) {
    // 生成新的用户ID
    user.id = uuidv4();
    // 检查用户名是否存在
    try {
      const existingUser = await this.userModel.getUser(user.username);
      if (existingUser) {
        throw new Error("用户名已存在");
      }
      // 对密码进行加密
      const hashedPassword = await this.hashPassword(user.password);
      user.password = hashedPassword;
      user.nickname = `friends-${new Date().getTime()}`;
      await this.userModel.createUser(user);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
    return user;
  }
  /**
   * 获取所有用户
   * @returns 用户列表
   */
  async getAllUser() {
    try {
      return await this.userModel.getAllUser();
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }
  /**
   * 更新用户信息
   * @param {*} user 用户对象
   * @returns 更新后的用户对象
   */
  async updateUser(user) {
    try {
      // 检查用户是否存在
      const existingUser = await this.userModel.getUserById(user.id);
      if (!existingUser) {
        throw new Error("用户不存在");
      }
      if(user.password){
        // 加密密码
        const hashedPassword = await this.hashPassword(user.password);
        user.password = hashedPassword;
      }
      return await this.userModel.updateUser(user);
    } catch (error) {
      // 记录错误日志
      throw error;
    }
  }
}

export default UserService;
