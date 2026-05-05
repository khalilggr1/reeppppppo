// ===== Routes: /api/dashboard =====
// Each role sees ONLY data within their own hierarchy.
// All numbers come live from DB — never from token.
'use strict';
const router = require('express').Router();
const db     = require('../database/db');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/', (req, res) => {
  const me   = db.findById(req.user.id);
  const role = me.role;

  // My direct children
  const children = db.getChildren(me.id);
  // All descendants (any depth)
  const descendants = db.getDescendants(me.id);

  // Helper: count descendant roles
  const countRole = r => descendants.filter(u => u.role === r).length;

  // Recent transactions visible to me (my own + my downline)
  const { rows: recentTxns } = db.getTransactionsVisible(me.id, { limit: 15 });

  // ── Owner ─────────────────────────────────────────────────
  if (role === 'owner') {
    const allUsers   = db.users.filter(u => u.id !== me.id);
    const totalInNet = allUsers.reduce((s, u) => s + u.balance, 0);
    const { rows: allTxns } = db.getAllTransactions({ limit: 15 });
    return res.json({
      role:       'owner',
      my_balance: me.balance,
      stats: {
        total_users:         allUsers.length,
        total_super_agents:  countRole('super_agent'),
        total_agents:        countRole('agent'),
        total_cashiers:      countRole('cashier'),
        total_players:       countRole('user'),
        total_in_network:    parseFloat(totalInNet.toFixed(2)),
        active_players:      descendants.filter(u => u.role === 'user' && u.status === 'active').length,
      },
      subordinates:        children.map(c => db.safe(c)),
      recent_transactions: allTxns,
    });
  }

  // ── Super Agent ───────────────────────────────────────────
  if (role === 'super_agent') {
    return res.json({
      role:       'super_agent',
      my_balance: me.balance,
      stats: {
        total_agents:    countRole('agent'),
        total_cashiers:  countRole('cashier'),
        total_players:   countRole('user'),
        total_in_network: parseFloat(descendants.reduce((s, u) => s + u.balance, 0).toFixed(2)),
        active_players:  descendants.filter(u => u.role === 'user' && u.status === 'active').length,
      },
      subordinates:        children.map(c => db.safe(c)),
      recent_transactions: recentTxns,
    });
  }

  // ── Agent ─────────────────────────────────────────────────
  if (role === 'agent') {
    return res.json({
      role:       'agent',
      my_balance: me.balance,
      stats: {
        total_cashiers:   countRole('cashier'),
        total_players:    countRole('user'),
        total_in_network: parseFloat(descendants.reduce((s, u) => s + u.balance, 0).toFixed(2)),
        active_players:   descendants.filter(u => u.role === 'user' && u.status === 'active').length,
      },
      subordinates:        children.map(c => db.safe(c)),
      recent_transactions: recentTxns,
    });
  }

  // ── Cashier ───────────────────────────────────────────────
  if (role === 'cashier') {
    const players = children.filter(c => c.role === 'user');
    return res.json({
      role:       'cashier',
      my_balance: me.balance,
      stats: {
        total_players:    players.length,
        active_players:   players.filter(p => p.status === 'active').length,
        suspended_players:players.filter(p => p.status === 'suspended').length,
        total_in_network: parseFloat(players.reduce((s, p) => s + p.balance, 0).toFixed(2)),
      },
      subordinates:        players.map(p => db.safe(p)),
      recent_transactions: recentTxns,
    });
  }

  // ── Player (read-only) ────────────────────────────────────
  const myTxns = db.getTransactionsFor(me.id, { limit: 20 });
  return res.json({
    role:                'user',
    user:                db.safe(me),
    balance:             me.balance,
    recent_transactions: myTxns,
  });
});

module.exports = router;
