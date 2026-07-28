import BaseModel from "../models/base.model.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();
/**
 * 用户数据访问层
 * 数据库字段
 * @param {*} id 用户ID
 * @param {*} username 用户名
 * @param {*} password 密码
 * @param {*} email 邮箱
 * @param {*} nickname 昵称
 * @param {*} avatar 头像
 * @param {*} bio 个人简介
 * @param {*} createdAt 创建时间
 * @param {*} updatedAt 更新时间
 */
class UserModel extends BaseModel {
  constructor() {
    super("user");
  }

  /**
   * 根据用户名获取用户信息
   * @param {*} username 用户名
   * @returns 用户对象
   */
  async getUser(username) {
    try {
      return await this.getOne({ username });
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }
  async getUserById(id){
    try{
      return await this.getOne({ id });
    }catch(error){
      // 抛出错误，让调用者处理
      throw error;
    }
  }

  /**
   * 创建用户
   * @param {*} user 用户对象
   * @returns 创建的用户对象
   */
  async createUser(user) {
    try {
      return await this.create(user);
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }

  /**
   * 根据用户ID获取用户信息
   * @param {*} id 用户ID
   * @returns 用户对象
   */
  async getUserById(id) {
    try {
      return await this.getOne({ id });
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }
  /**
   * 获取所有用户
   * @returns 用户列表
   */
  async getAllUser() {
    try {
      return await this.findAll();
    } catch (error) {
      // 记录错误日志
      logger.error(error.message);
      throw error;
    }
  }
  /**
   * 更新用户信息
   * @param {*} user 用户对象
   * @returns 更新后的用户对象
   */
  async updateUser(user) {
    let id = user.id;
    delete user.id;
    try {
     return  await this.update(id, user);
    } catch (error) {
      throw error;
    }
  }
}

export default UserModel;
