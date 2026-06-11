import db from "../configs/db.config.js";
/**
 * 基础模型
 */
class BaseModel {
  constructor(tableName) {
    this.tableName = tableName;
  }

  async findAll() {
    const sql = `SELECT * FROM ${this.tableName}`;
    return await db.getAll(sql);
  }

  /**
   * 根据ID查询记录
   * @param {*} id 记录ID
   * @returns 记录
   */
  async findById(id) {
    const sql = `SELECT * FROM ${this.tableName} WHERE id = ?`;
    return await db.getOne(sql, [id]);
  }

  /**
   * 创建记录
   * @param {*} data 创建数据
   * @returns 创建后的记录
   */
  async create(data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map(() => "?").join(",");

    const sql = `INSERT INTO ${this.tableName} (${keys.join(
      ","
    )}) VALUES (${placeholders})`;
    console.log(sql, values);
    const result = await db.execute(sql, values);

    return await this.findById(result.insertId);
  }

  /**
   * 更新记录
   * @param {*} id 记录ID
   * @param {*} data 更新数据
   * @returns 更新后的记录
   */

  async update(id, data) {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const setClause = keys.map(key => `${key} = ?`).join(",");

    const sql = `UPDATE ${this.tableName} SET ${setClause} WHERE id = ?`;
    const result = await db.execute(sql, [...values, id]);
    const affectedRows = result.affectedRows;

    if (affectedRows > 0) {
      return await this.findById(id);
    }
    return null;
  }

  /**
   * 删除记录
   * @param {*} id 记录ID
   * @returns 删除结果
   */
  async delete(id) {
    const sql = `DELETE FROM ${this.tableName} WHERE id = ?`;
    return await db.execute(sql, [id]);
  }

  /**
   * 根据条件查询记录
   * @param {*} condition 查询条件
   * @returns 查询结果
   */
  async getOne(condition) {
    const keys = Object.keys(condition);
    const values = Object.values(condition);
    const whereClause = keys.map(key => `${key} = ?`).join(" AND ");
    const sql = `SELECT * FROM ${this.tableName} WHERE ${whereClause}`;
    return await db.getOne(sql, values);
  }

  /**
   * 自定义查询条件查询语句
   * @param {*} sql SQL 语句
   * @param {*} params 参数数组
   * @returns 查询结果
   */
  async query(sql, params = []) {
    return await db.queryJoin(sql, params);
  }
}

export default BaseModel;
