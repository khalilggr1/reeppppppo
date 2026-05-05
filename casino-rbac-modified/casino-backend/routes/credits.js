// ===== Routes: /api/credits =====
// Balance flows ONLY downward via db.transfer()
// No user can give more than they have
// Players are blocked from this API entirely
'use strict';
const router = require('express').Router();
const db     = require('../database/db');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

// Players cannot use credit system at all
router.use((req, res, next) => {
  if (req.user.role === 'user')
    return res.status(403).json({ error: 'Players cannot use the credit management system.' });
  next();
});

// WebSocket helpers
const emit = (io, userId, event, data) => { if (io) io.to(`user:${userId}`).emit(event, data); };

// ─────────────────────────────────────────────────────────────
// GET /api/credits/balance
// My balance + my direct children's balances
// ─────────────────────────────────────────────────────────────
router.get('/balance', (req, res) => {
  const me       = db.findById(req.user.id);
  const children = db.getChildren(req.user.id);

  res.json({
    me: {
      id:       me.id,
      username: me.username,
      role:     me.role,
      balance:  me.balance,
    },
    subordinates: children.map(c => ({
      id:       c.id,
      username: c.username,
      role:     c.role,
      balance:  c.balance,
      status:   c.status,
    })),
    total_distributed: parseFloat(children.reduce((s, c) => s + c.balance, 0).toFixed(2)),
  });
});

// ─────────────────────────────────────────────────────────────
// POST /api/credits/deposit
// Send balance DOWN to a direct child
// Body: { to_user_id, amount, note? }
// ─────────────────────────────────────────────────────────────
router.post('/deposit', (req, res) => {
  try {
    const { to_user_id, amount, note } = req.body;
    if (!to_user_id) return res.status(400).json({ error: 'to_user_id is required' });
    if (!amount || parseFloat(amount) <= 0)
      return res.status(400).json({ error: 'Amount must be greater than 0' });

    const me = db.findById(req.user.id);

    // Must be a direct child
    if (!db.isDirectChild(me.id, to_user_id))
      return res.status(403).json({
        error: `You can only deposit to your direct subordinates.`,
      });

    const result = db.transfer({
      senderId:   me.id,
      receiverId: to_user_id,
      amount:     parseFloat(parseFloat(amount).toFixed(2)),
      note:       note || `Deposit from ${me.username}`,
    });

    const io = req.app.get('io');
    emit(io, result.sender.id,   'balance:update', { balance: result.sender.balance });
    emit(io, result.receiver.id, 'balance:update', { balance: result.receiver.balance });
    emit(io, result.receiver.id, 'notification', {
      type: 'success', title: 'Credits received',
      message: `$${result.amount.toFixed(2)} deposited by ${result.sender.username}`,
    });

    res.json({
      success: true,
      message: `$${result.amount.toFixed(2)} deposited to ${result.receiver.username}`,
      txn_id:  result.txn_id,
      sender:   { id: result.sender.id,   username: result.sender.username,   new_balance: result.sender.balance },
      receiver: { id: result.receiver.id, username: result.receiver.username, new_balance: result.receiver.balance },
      amount:   result.amount,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/credits/withdraw
// Take balance BACK UP from a direct child
// Body: { from_user_id, amount, note? }
// ─────────────────────────────────────────────────────────────
router.post('/withdraw', (req, res) => {
  try {
    const { from_user_id, amount, note } = req.body;
    if (!from_user_id) return res.status(400).json({ error: 'from_user_id is required' });
    if (!amount || parseFloat(amount) <= 0)
      return res.status(400).json({ error: 'Amount must be greater than 0' });

    const me   = db.findById(req.user.id);
    const from = db.findById(from_user_id);
    if (!from) return res.status(404).json({ error: 'User not found' });

    if (!db.isDirectChild(me.id, from_user_id))
      return res.status(403).json({ error: 'You can only withdraw from your direct subordinates.' });

    // Transfer is FROM child TO me
    const result = db.transfer({
      senderId:   from_user_id,
      receiverId: me.id,
      amount:     parseFloat(parseFloat(amount).toFixed(2)),
      note:       note || `Withdrawal by ${me.username}`,
    });

    const io = req.app.get('io');
    emit(io, result.sender.id,   'balance:update', { balance: result.sender.balance });
    emit(io, result.receiver.id, 'balance:update', { balance: result.receiver.balance });
    emit(io, result.sender.id, 'notification', {
      type: 'warning', title: 'Credits withdrawn',
      message: `$${result.amount.toFixed(2)} withdrawn by ${result.receiver.username}`,
    });

    res.json({
      success: true,
      message: `$${result.amount.toFixed(2)} withdrawn from ${result.sender.username}`,
      txn_id:  result.txn_id,
      from:    { id: result.sender.id,   username: result.sender.username,   new_balance: result.sender.balance },
      to:      { id: result.receiver.id, username: result.receiver.username, new_balance: result.receiver.balance },
      amount:  result.amount,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/credits/history
// My own credit transaction history
// ─────────────────────────────────────────────────────────────
router.get('/history', (req, res) => {
  const { limit = 50, offset = 0 } = req.query;
  const history = db.getTransactionsFor(req.user.id, {
    limit:  parseInt(limit),
    offset: parseInt(offset),
  });
  res.json({ history, total: history.length });
});

// ─────────────────────────────────────────────────────────────
// GET /api/credits/subordinates
// My direct children with live balances
// ─────────────────────────────────────────────────────────────
router.get('/subordinates', (req, res) => {
  const children = db.getChildren(req.user.id);
  res.json({
    subordinates: children.map(c => ({
      id:       c.id,
      username: c.username,
      role:     c.role,
      balance:  c.balance,
      status:   c.status,
      parentId: c.parentId,
    })),
  });
});

module.exports = router;
