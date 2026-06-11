import UserModel from "../dao/user.dao.js";
import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();
/**
 * 用户服务层
 */
class UserService {
  constructor() {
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
      logger.error(error.message);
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
      logger.error(error.message);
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
        throw new Error("用户名或密码错误");
      }
      // 验证密码是否匹配
      const isPasswordValid = await this.comparePassword(
        password,
        user.password
      );
      if (!isPasswordValid) {
        throw new Error("用户名或密码错误");
      }
      return user;
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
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
      await this.userModel.createUser(user);
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
    return user;
  }
}

export default UserService;
