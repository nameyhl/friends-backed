// db.js
import mysql from "mysql2";

class Database {
  constructor() {
    this.pool = mysql.createPool({
      host: process.env.DB_HOST || "localhost",
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "root",
      database: process.env.DB_NAME || "friends",
      port: process.env.DB_PORT || 3306,
      connectionLimit: 10,
      waitForConnections: true
    });
    this.promisePool = this.pool.promise();
  }

  // 查询单条数据
  async getOne(sql, params = []) {
    const [rows] = await this.promisePool.query(sql, params);
    return rows[0];
  }

  // 查询多条数据
  async getAll(sql, params = []) {
    const [rows] = await this.promisePool.query(sql, params);
    return rows;
  }

  // 执行增删改操作
  async execute(sql, params = []) {
    const [result] = await this.promisePool.query(sql, params);
    return result;
  }

  // 夺标联查操作
  async queryJoin(sql, params = []) {
    const [rows] = await this.promisePool.query(sql, params);
    return rows;
  }

  // 事务操作
  async transaction(callback) {
    const connection = await this.promisePool.getConnection();
    await connection.beginTransaction();

    try {
      const result = await callback(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}

export default new Database();
