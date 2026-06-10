import dbConfig from '../configs/db.config.js';

class UserModel {
  constructor() {
    this.db = dbConfig;
  }

  async getUser(username) {
    const sql = 'SELECT * FROM user WHERE username = ?';
    return await this.db.getOne(sql, [username]);
  }

  async createUser(user) {
    const sql = 'INSERT INTO user (username, password, id) VALUES (?, ?, ?)';
    return await this.db.execute(sql, [user.username, user.password, user.id]);
  }

  async getUserById(id) {
    const sql = 'SELECT * FROM user WHERE id = ?';
    return await this.db.getOne(sql, [id]);
  }

  async updateUser(user) {
    const sql = 'UPDATE user SET username = ?, password = ? WHERE id = ?';
    return await this.db.execute(sql, [user.username, user.password, user.id]);
  }


}

export default new UserModel();