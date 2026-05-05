// ===== Routes: /api/transactions =====
// Each role sees ONLY transactions of users in their downline.
// No direct balance edits here — all via /api/credits
'use strict';
const router = require('express').Router();
const db     = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

// ── GET /api/transactions ────────────────────────────────────
// Returns credit transactions visible to the logged-in user
// Query params:
//   type     — 'credit_in' | 'credit_out'
//   username — filter by username substring
//   from     — ISO date string, inclusive start  (e.g. 2024-01-01)
//   to       — ISO date string, inclusive end    (e.g. 2024-12-31)
//   page     — page number (default 1)
//   limit    — page size   (default 50)
router.get('/', authorize('owner','super_agent','agent','cashier'), (req, res) => {
  const { type, username, from, to, page = 1, limit = 50 } = req.query;
  const me = db.findById(req.user.id);

  // Build the set of user IDs visible to me
  const visibleIds = new Set([me.id, ...db.getDescendants(me.id).map(u => u.id)]);

  let list = db.transactions.filter(t => visibleIds.has(t.player_id));

  // — Type filter
  if (type) list = list.filter(t => t.type === type);

  // — Username filter (searches both sides of the transfer)
  if (username) {
    const q = username.toLowerCase();
    list = list.filter(t =>
      t.username?.toLowerCase().includes(q) ||
      t.counterpart_username?.toLowerCase().includes(q)
    );
  }

  // — Date-range filters (backend-side, inclusive)
  if (from) {
    const fromTs = new Date(from).setHours(0, 0, 0, 0);
    list = list.filter(t => new Date(t.created_at).getTime() >= fromTs);
  }
  if (to) {
    const toTs = new Date(to).setHours(23, 59, 59, 999);
    list = list.filter(t => new Date(t.created_at).getTime() <= toTs);
  }

  list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const total = list.length;
  const lim   = parseInt(limit);
  const pg    = parseInt(page);
  const start = (pg - 1) * lim;

  // Summary stats (scoped to filtered results)
  const inTotal  = list.filter(t => t.type === 'credit_in').reduce((s, t)  => s + t.amount, 0);
  const outTotal = list.filter(t => t.type === 'credit_out').reduce((s, t) => s + t.amount, 0);

  res.json({
    transactions: list.slice(start, start + lim),
    total,
    page:  pg,
    pages: Math.ceil(total / lim) || 1,
    stats: {
      total_received: parseFloat(inTotal.toFixed(2)),
      total_sent:     parseFloat(outTotal.toFixed(2)),
      net:            parseFloat((inTotal - outTotal).toFixed(2)),
    },
  });
});

// ── GET /api/transactions/history ────────────────────────────
// My personal credit history (alias of /credits/history)
router.get('/history', (req, res) => {
  const { limit = 30, offset = 0 } = req.query;
  const history = db.getTransactionsFor(req.user.id, {
    limit:  parseInt(limit),
    offset: parseInt(offset),
  });
  res.json({ history, total: history.length });
});

// ── GET /api/transactions/:id ─────────────────────────────────
router.get('/:id', authorize('owner','super_agent','agent','cashier'), (req, res) => {
  const txn = db.transactions.find(t => t.id === req.params.id);
  if (!txn) return res.status(404).json({ error: 'Transaction not found' });

  const me = db.findById(req.user.id);
  const visibleIds = new Set([me.id, ...db.getDescendants(me.id).map(u => u.id)]);
  if (!visibleIds.has(txn.player_id))
    return res.status(403).json({ error: 'Access denied' });

  res.json({ transaction: txn });
});

module.exports = router;
