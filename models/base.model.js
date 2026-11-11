import db from "../configs/db.config.js";
import { formatTime } from "../utils/index.js";

class BaseModel {
  constructor(tableName) {
    this.tableName = tableName;
  }

  /**
   * 生成业务主键：13 位毫秒 + 6 位随机后缀（避免同毫秒并发撞主键）
   * @returns {string} 业务主键
   */
  static generateId() {
    const suffix = Math.random().toString().slice(2, 8).padEnd(6, "0");
    return `${Date.now()}${suffix}`;
  }

  // 事务
  async transaction(callback) {
    return await db.transaction(callback);
  }

  async executeSql(sql, params = [], connection = null) {
    if (connection) {
      const [result] = await connection.query(sql, params);
      return result;
    }
    return await db.execute(sql, params);
  }

  async querySql(sql, params = [], connection = null) {
    if (connection) {
      const [rows] = await connection.query(sql, params);
      return rows;
    }
    return await db.getAll(sql, params);
  }

  // 查询所有-未删除的记录
  async findAll() {
    const sql = `SELECT * FROM ${this.tableName} WHERE isDelete = 0`;
    return await db.getAll(sql);
  }

  // 查询所有-已删除的记录
  async findAllDeleted() {
    const sql = `SELECT * FROM ${this.tableName} WHERE isDelete = 1`;
    return await db.getAll(sql);
  }

  /**
   * 根据ID查询记录
   * @param {*} id 记录ID
   * @returns 记录
   */
  async findById(id) {
    const sql = `SELECT * FROM ${this.tableName} WHERE id = ? AND isDelete = 0`;
    return await db.getOne(sql, [id]);
  }

  /**
   * 根据参数查询记录 - 未删除的记录
   * @param {*} params 查询参数
   * @returns 查询结果
   */
  async findByParams(params) {
    let whereClause = "";
    if (params) {
      whereClause =
        Object.keys(params)
          .map(key => `${key} = ?`)
          .join(" AND ") + " AND isDelete = 0";
    }
    const sql = `SELECT * FROM ${this.tableName} WHERE ${whereClause}`;
    return await db.getAll(sql, Object.values(params));
  }
  /**
   * 根据参数查询记录 - 已删除的记录
   * @param {*} params 查询参数
   * @returns 查询结果
   */
  async findByParamsDeleted(params) {
    let whereClause = "";
    if (params) {
      whereClause =
        Object.keys(params)
          .map(key => `${key} = ?`)
          .join(" AND ") + " AND isDelete = 1";
    }
    const sql = `SELECT * FROM ${this.tableName} WHERE ${whereClause}`;
    return await db.getAll(sql, Object.values(params));
  }

  /**
   * 创建记录
   * @param {*} data 创建数据
   * @returns 创建后的记录
   */
  async create(data) {
    const { sql, values } = this.createSql(data);

    const result = await db.execute(sql, values);
    return await this.findById(result.insertId);
  }

  // 创建记录sql
  createSql(data) {
    if (!data?.createdAt) {
      data.createdAt = formatTime(new Date());
    }
    if (!data?.updatedAt) {
      data.updatedAt = formatTime(new Date());
    }
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = keys.map(() => "?").join(",");

    const sql = `INSERT INTO ${this.tableName} (${keys.join(
      ","
    )}) VALUES (${placeholders})`;
    return {
      sql,
      values
    };
  }

  /**
   * 更新记录
   * @param {*} id 记录ID
   * @param {*} data 更新数据
   * @returns 更新后的记录
   */

  async update(id, data) {
    data = {
      updatedAt: new Date()
        .toLocaleString()
        .replace(/\//g, "-")
        .replace("T", " "),
      ...data
    };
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
  async delete(data) {
    // 通过修改isDelete参数来实现逻辑删除
    // 1、修改的记录查询参数
    let values = Object.values(data);
    let whereClause =
      Object.keys(data)
        .map(key => `${key} = ?`)
        .join(" AND ") + " AND isDelete = 0";
    const sql = `UPDATE ${this.tableName} SET isDelete = 1 WHERE ${whereClause}`;

    return await db.execute(sql, values);
  }

  /**
   * 修改表的isDelete字段
   * @param {*} id 记录ID
   * @param {*} data 更新数据
   * @returns 更新结果
   */
  async updateIsDelete(id) {
    let sql = `UPDATE ${this.tableName} SET isDelete = ? WHERE id = ?`;
    return await db.execute(sql, [0, id]);
  }

  /**
   * 根据条件查询记录
   * @param {*} condition 查询条件
   * @returns 查询结果
   */
  async getOne(condition) {
    const keys = Object.keys(condition);
    const values = Object.values(condition);
    const whereClause =
      keys.map(key => `${key} = ?`).join(" AND ") + " AND isDelete = 0";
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

  /**
   * 分页查询
   * @param {*} page 页码
   * @param {*} pageSize 每页数量
   * @param {*} params 查询参数
   * @returns 查询结果
   */
  async paginate(page, pageSize, params = {}) {
    const offset = (page - 1) * pageSize;
    // 添加isDelete=0条件
    const whereClause =
      Object.keys(params)
        .map(key => `${key} = ?`)
        .join(" AND ") + " AND isDelete = 0";
    const sql = `SELECT * FROM ${this.tableName} WHERE ${whereClause} ORDER BY createdAt DESC LIMIT ${offset}, ${pageSize}`;
    return await db.getAll(sql, [...Object.values(params), 0]);
  }

  /**
   * 通过视图查询
   * @param {*} viewName 视图名称
   * @param {*} params 查询参数
   * @returns 查询结果
   */
  async queryViewPaginate(viewName, params = {}) {
    const { page, size, ...restParams } = params;
    const offset = (page - 1) * size;
    // 添加isDelete=0条件
    let whereClause = "";
    let values = Object.values(restParams);
    if (restParams) {
      whereClause = Object.keys(restParams)
        .map(key => `${key} = ?`)
        .join(" AND ");
    }
    if (whereClause) {
      whereClause += " AND isDelete = 0";
    } else {
      whereClause = "isDelete = 0";
    }
    let sql = `SELECT * FROM ${viewName} WHERE ${whereClause}`;
    if (page && size) {
      sql += ` ORDER BY createdAt DESC LIMIT ${offset}, ${size}`;
    }

    return await db.getAll(sql, values);
  }

  /**
   * 所有的数量
   * @returns 数量
   */
  async getCount() {
    const sql = `SELECT COUNT(*) AS total FROM ${this.tableName} WHERE isDelete = 0`;
    return await db.getAll(sql);
  }

  /**
   * 通过视图查询
   * @param {*} viewName 视图名称
   * @param {*} params 查询参数
   * @returns 查询结果
   */
  async queryView(viewName, params = {}) {
    // 添加isDelete=0条件
    let whereClause = "";
    const values = [];

    if (params) {
      const conditions = [];
      for (const key of Object.keys(params)) {
        const value = params[key];
        if (value && typeof value === "object" && !Array.isArray(value)) {
          if (value.gte !== undefined) {
            conditions.push(`${key} >= ?`);
            values.push(value.gte);
          }
          if (value.lte !== undefined) {
            conditions.push(`${key} <= ?`);
            values.push(value.lte);
          }
          if (value.gt !== undefined) {
            conditions.push(`${key} > ?`);
            values.push(value.gt);
          }
          if (value.lt !== undefined) {
            conditions.push(`${key} < ?`);
            values.push(value.lt);
          }
          if (value.ne !== undefined) {
            conditions.push(`${key} != ?`);
            values.push(value.ne);
          }
        } else {
          // 普通等值查询
          conditions.push(`${key} = ?`);
          values.push(value);
        }
      }
      whereClause = conditions.join(" AND ");
    }

    if (whereClause) {
      whereClause += " AND isDelete = 0";
    } else {
      whereClause = "isDelete = 0";
    }

    let sql = `SELECT * FROM ${viewName} WHERE ${whereClause}`;

    return await db.getAll(sql, values);
  }

  /**
   * 查询视图部分字段
   * @param {*} viewName 视图名称
   * @param {*} params 查询参数
   * @param {*} needParams 需要的参数
   * @returns 查询结果
   */
  async queryViewNeed(viewName, params = {}, needParams = []) {
    let whereClause = "";
    if (params) {
      whereClause = Object.keys(params)
        .map(key => `${key} = ?`)
        .join(" AND ");
    }
    if (whereClause) {
      whereClause += " AND isDelete = 0";
    } else {
      whereClause = "isDelete = 0";
    }

    let sql = `SELECT ${needParams.join(
      ","
    )} FROM ${viewName} WHERE ${whereClause}`;
    return await db.getAll(sql, Object.values(params));
  }

  /**
   * 查询指定参数
   * @param {*} viewName 视图名称
   * @param {*} params 查询参数
   * @param {*} needParams 需要的参数
   * @param {*} sortClause 排序语句（可选），如 "createdAt DESC"
   * @returns 查询结果
   */
  async queryViewParams(
    viewName,
    params = {},
    needParams = [],
    sortClause = ""
  ) {
    let whereClause = "";
    if (params) {
      whereClause = Object.keys(params)
        .map(key => `${key} = ?`)
        .join(" AND ");
    }
    if (whereClause) {
      whereClause += " AND isDelete = 0";
    } else {
      whereClause = "isDelete = 0";
    }
    let sql = `SELECT ${needParams.join(
      ","
    )} FROM ${viewName} WHERE ${whereClause}`;
    if (sortClause) {
      sql += ` ORDER BY ${sortClause}`;
    }
    return await db.getAll(sql, Object.values(params));
  }
}

export default BaseModel;
