// ===== Model: Transaction (MySQL) =====
const db   = require('../config/db');
const { v4: uuidv4 } = require('uuid');

const Transaction = {

  async findById(id) {
    const [rows] = await db.query(
      `SELECT t.*, u.username as player_name
       FROM transactions t
       JOIN users u ON t.player_id = u.id
       WHERE t.id = ?`, [id]
    );
    return rows[0] || null;
  },

  async list({ player_id, type, status, page = 1, limit = 20 } = {}) {
    let sql    = `SELECT t.*, u.username as player_name FROM transactions t JOIN users u ON t.player_id = u.id WHERE 1=1`;
    let params = [];

    if (player_id) { sql += ' AND t.player_id = ?'; params.push(player_id); }
    if (type)      { sql += ' AND t.type = ?';      params.push(type); }
    if (status)    { sql += ' AND t.status = ?';    params.push(status); }

    const [countRows] = await db.query(sql.replace('SELECT t.*, u.username as player_name', 'SELECT COUNT(*) AS total'), params);
    const total = countRows[0].total;

    sql += ' ORDER BY t.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), (page - 1) * parseInt(limit));

    const [rows] = await db.query(sql, params);
    return { transactions: rows, total, pages: Math.ceil(total / limit) };
  },

  async stats() {
    const [rows] = await db.query(`
      SELECT
        SUM(CASE WHEN type='deposit'    AND status='completed' THEN amount ELSE 0 END) AS total_deposits,
        SUM(CASE WHEN type='withdrawal' AND status='completed' THEN amount ELSE 0 END) AS total_withdrawals,
        COUNT(CASE WHEN status='pending' THEN 1 END) AS pending_count,
        COUNT(*) AS total_count
      FROM transactions
    `);
    return rows[0];
  },

  async create({ player_id, type, amount, method = 'card', status = 'pending', reference = null, note = null }, conn = null) {
    const q = conn || db;
    // Get current balance for audit
    const [balRows] = await q.query('SELECT balance FROM users WHERE id = ?', [player_id]);
    const balBefore = balRows[0]?.balance || 0;
    const balAfter  = type === 'deposit' ? balBefore + amount : balBefore - amount;

    const id = uuidv4();
    await q.query(
      `INSERT INTO transactions (id, player_id, type, amount, balance_before, balance_after, method, status, reference, note)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [id, player_id, type, amount, balBefore, balAfter, method, status, reference, note]
    );
    return Transaction.findById(id);
  },

  async approve(id, approved_by) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const txn = await Transaction.findById(id);
      if (!txn || txn.status !== 'pending') throw new Error('Transaction not pending');

      await conn.query('UPDATE transactions SET status = ?, approved_by = ? WHERE id = ?', ['completed', approved_by, id]);

      // For deposits that were completed on creation — no balance update needed
      // For withdrawals — already deducted, just mark completed

      await conn.commit();
      return Transaction.findById(id);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async reject(id, rejected_by) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const txn = await Transaction.findById(id);
      if (!txn || txn.status !== 'pending') throw new Error('Transaction not pending');

      await conn.query('UPDATE transactions SET status = ?, approved_by = ?, note = ? WHERE id = ?',
        ['rejected', rejected_by, 'Rejected by admin', id]);

      // Refund if withdrawal
      if (txn.type === 'withdrawal') {
        await conn.query('UPDATE users SET balance = balance + ? WHERE id = ?', [txn.amount, txn.player_id]);
      }

      await conn.commit();
      return Transaction.findById(id);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },
};

module.exports = Transaction;
