// ===== Model: User (MySQL) =====
const db   = require('../config/db');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const User = {

  // ── Find ──────────────────────────────────────────────────
  async findById(id) {
    const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [id]);
    return rows[0] || null;
  },

  async findByEmail(email) {
    const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    return rows[0] || null;
  },

  async findByUsername(username) {
    const [rows] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
    return rows[0] || null;
  },

  // ── List with filters ──────────────────────────────────────
  async list({ role = 'user', status, search, agent_id, page = 1, limit = 20 } = {}) {
    let sql    = 'SELECT * FROM users WHERE role = ?';
    let params = [role];

    if (status) { sql += ' AND status = ?'; params.push(status); }
    if (agent_id) { sql += ' AND agent_id = ?'; params.push(agent_id); }
    if (search) {
      sql += ' AND (username LIKE ? OR email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    // Count total
    const [countRows] = await db.query(sql.replace('SELECT *', 'SELECT COUNT(*) AS total'), params);
    const total = countRows[0].total;

    // Paginate
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), (page - 1) * parseInt(limit));

    const [rows] = await db.query(sql, params);
    return { users: rows.map(User.safe), total, pages: Math.ceil(total / limit) };
  },

  // ── Create ────────────────────────────────────────────────
  async create({ username, email, password, role = 'user', status = 'kyc_pending', balance = 0, currency = 'USD', agent_id = null }) {
    const id   = uuidv4();
    const hash = bcrypt.hashSync(password, 10);
    await db.query(
      'INSERT INTO users (id, username, email, password_hash, role, status, balance, currency, agent_id) VALUES (?,?,?,?,?,?,?,?,?)',
      [id, username, email, hash, role, status, balance, currency, agent_id]
    );
    return User.findById(id);
  },

  // ── Update ────────────────────────────────────────────────
  async update(id, fields) {
    const allowed = ['status','email','username','first_name','last_name','phone','country','kyc_verified','last_login'];
    const sets    = Object.keys(fields).filter(k => allowed.includes(k));
    if (!sets.length) return null;
    const sql    = `UPDATE users SET ${sets.map(k => `${k} = ?`).join(', ')} WHERE id = ?`;
    const params = [...sets.map(k => fields[k]), id];
    await db.query(sql, params);
    return User.findById(id);
  },

  // ── Balance ───────────────────────────────────────────────
  async updateBalance(id, delta) {
    // Uses atomic SQL — safe for concurrent requests
    await db.query(
      'UPDATE users SET balance = balance + ? WHERE id = ? AND balance + ? >= 0',
      [delta, id, delta]
    );
    return User.findById(id);
  },

  // ── Suspend toggle ────────────────────────────────────────
  async toggleSuspend(id) {
    const user = await User.findById(id);
    if (!user) return null;
    const next = user.status === 'suspended' ? 'active' : 'suspended';
    await db.query('UPDATE users SET status = ? WHERE id = ?', [next, id]);
    return { ...user, status: next };
  },

  // ── Delete ────────────────────────────────────────────────
  async delete(id) {
    await db.query('DELETE FROM users WHERE id = ?', [id]);
  },

  // ── Safe (remove password) ────────────────────────────────
  safe(user) {
    if (!user) return null;
    const { password_hash, ...safe } = user;
    return safe;
  },

  // ── Verify password ───────────────────────────────────────
  verifyPassword(plain, hash) {
    return bcrypt.compareSync(plain, hash);
  },
};

module.exports = User;
