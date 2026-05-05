// ===== GitSlotPark Seamless Wallet API V2 — Callback Handler =====
// GitSlotPark calls THIS server for every player action.
// All endpoints must return HTTP 200 with JSON { status, ... }.
//
// Flow:
//  1. Player clicks Play → /api/launch creates a session token, returns iFrame URL
//  2. Game loads         → GSP calls /api/gsp/authenticate
//  3. Player bets        → GSP calls /api/gsp/debit
//  4. Player wins        → GSP calls /api/gsp/credit
//  5. Round cancelled    → GSP calls /api/gsp/refund
//  6. Free spin win      → GSP calls /api/gsp/freespin
'use strict';

const router = require('express').Router();
const crypto = require('crypto');
const db     = require('../database/db');

// ── Status codes per GitSlotPark spec ────────────────────────
const STATUS = {
  OK:               0,
  INVALID_TOKEN:    2,
  PLAYER_NOT_FOUND: 3,
  INVALID_SIGN:     4,
  DUPLICATE_TX:     5,
  INSUFFICIENT:     6,
  BET_NOT_FOUND:    7,
  INTERNAL_ERROR:   99,
};

// ── In-memory session store: token → userId ──────────────────
// Populated by /api/launch when a game is launched.
// Exported so launch.js can register new sessions.
const playerSessions = new Map();
exports.playerSessions = playerSessions;

// ── In-memory idempotency store: txnId → { balance_after } ──
// Prevents double-processing if GSP retries a request.
const processedTxns = new Map();

// ── Helpers ──────────────────────────────────────────────────
// Verify MD5 signature: MD5(token + GSP_API_SECRET) === body.hash
function verifySignature(body) {
  const secret = process.env.GSP_API_SECRET || '';
  if (!secret) return true; // skip check if secret not set (dev only)
  const expected = crypto
    .createHash('md5')
    .update((body.token || '') + secret)
    .digest('hex')
    .toUpperCase();
  return (body.hash || '').toUpperCase() === expected;
}

// Balance is stored as integer cents internally, API uses decimal
const toDecimal = (cents) => parseFloat((cents / 100).toFixed(2));
const toCents   = (dec)   => Math.round(parseFloat(dec) * 100);

// Emit real-time balance update to player via WebSocket
function pushBalance(req, userId, balance) {
  const io = req.app.get('io');
  if (io) io.to(`user:${userId}`).emit('balance:update', { balance });
}

// ── Signature guard on every request ─────────────────────────
router.use((req, res, next) => {
  if (!verifySignature(req.body)) {
    return res.json({ status: STATUS.INVALID_SIGN, msg: 'Invalid signature' });
  }
  next();
});

// ═══════════════════════════════════════════════════════════════════
// POST /api/gsp/authenticate
// Called when player opens a game. Returns player info + balance.
// Body: { token, hash }
// ═══════════════════════════════════════════════════════════════════
router.post('/authenticate', (req, res) => {
  try {
    const { token } = req.body;

    const userId = playerSessions.get(token);
    if (!userId)
      return res.json({ status: STATUS.INVALID_TOKEN, msg: 'Token not found or expired' });

    const user = db.findById(userId);
    if (!user)
      return res.json({ status: STATUS.PLAYER_NOT_FOUND, msg: 'Player not found' });
    if (user.status === 'suspended')
      return res.json({ status: STATUS.PLAYER_NOT_FOUND, msg: 'Account suspended' });

    return res.json({
      status:    STATUS.OK,
      token,
      player_id: user.id,
      username:  user.username,
      currency:  user.currency || process.env.DEFAULT_CURRENCY || 'USD',
      balance:   toDecimal(user.balance),
    });
  } catch (err) {
    console.error('[GSP /authenticate]', err.message);
    return res.json({ status: STATUS.INTERNAL_ERROR, msg: 'Internal error' });
  }
});

// ═══════════════════════════════════════════════════════════════════
// POST /api/gsp/balance
// Called to get current balance (e.g. after a game round ends).
// Body: { token, hash }
// ═══════════════════════════════════════════════════════════════════
router.post('/balance', (req, res) => {
  try {
    const { token } = req.body;

    const userId = playerSessions.get(token);
    if (!userId)
      return res.json({ status: STATUS.INVALID_TOKEN, msg: 'Token not found or expired' });

    const user = db.findById(userId);
    if (!user)
      return res.json({ status: STATUS.PLAYER_NOT_FOUND, msg: 'Player not found' });

    return res.json({
      status:  STATUS.OK,
      balance: toDecimal(user.balance),
    });
  } catch (err) {
    console.error('[GSP /balance]', err.message);
    return res.json({ status: STATUS.INTERNAL_ERROR, msg: 'Internal error' });
  }
});

// ═══════════════════════════════════════════════════════════════════
// POST /api/gsp/debit
// Player places a bet — deduct from balance.
// Body: { token, amount, transaction_id, game_id, round_id, hash }
// ═══════════════════════════════════════════════════════════════════
router.post('/debit', (req, res) => {
  try {
    const { token, amount, transaction_id, game_id, round_id } = req.body;

    // Idempotency: same transaction_id → return cached result
    if (processedTxns.has(transaction_id)) {
      const cached = processedTxns.get(transaction_id);
      return res.json({ status: STATUS.OK, balance: cached.balance_after, transaction_id });
    }

    const userId = playerSessions.get(token);
    if (!userId)
      return res.json({ status: STATUS.INVALID_TOKEN, msg: 'Token not found or expired' });

    const user = db.findById(userId);
    if (!user)
      return res.json({ status: STATUS.PLAYER_NOT_FOUND, msg: 'Player not found' });

    const betCents = toCents(amount);
    if (user.balance < betCents)
      return res.json({ status: STATUS.INSUFFICIENT, msg: 'Insufficient balance', balance: toDecimal(user.balance) });

    // Deduct balance
    user.balance -= betCents;

    // Record in ledger
    db.transactions.unshift({
      id:            transaction_id,
      player_id:     user.id,
      username:      user.username,
      type:          'bet',
      amount:        -betCents,
      balance_after: user.balance,
      game_id:       game_id || null,
      round_id:      round_id || null,
      provider:      'GitSlotPark',
      status:        'completed',
      created_at:    new Date().toISOString(),
    });

    const balanceAfter = toDecimal(user.balance);
    processedTxns.set(transaction_id, { balance_after: balanceAfter });
    pushBalance(req, user.id, balanceAfter);

    return res.json({ status: STATUS.OK, balance: balanceAfter, transaction_id });
  } catch (err) {
    console.error('[GSP /debit]', err.message);
    return res.json({ status: STATUS.INTERNAL_ERROR, msg: 'Internal error' });
  }
});

// ═══════════════════════════════════════════════════════════════════
// POST /api/gsp/credit
// Player wins — add to balance.
// Body: { token, amount, transaction_id, game_id, round_id, hash }
// ═══════════════════════════════════════════════════════════════════
router.post('/credit', (req, res) => {
  try {
    const { token, amount, transaction_id, game_id, round_id } = req.body;

    if (processedTxns.has(transaction_id)) {
      const cached = processedTxns.get(transaction_id);
      return res.json({ status: STATUS.OK, balance: cached.balance_after, transaction_id });
    }

    const userId = playerSessions.get(token);
    if (!userId)
      return res.json({ status: STATUS.INVALID_TOKEN, msg: 'Token not found or expired' });

    const user = db.findById(userId);
    if (!user)
      return res.json({ status: STATUS.PLAYER_NOT_FOUND, msg: 'Player not found' });

    const winCents = toCents(amount);
    user.balance  += winCents;

    db.transactions.unshift({
      id:            transaction_id,
      player_id:     user.id,
      username:      user.username,
      type:          'win',
      amount:        winCents,
      balance_after: user.balance,
      game_id:       game_id || null,
      round_id:      round_id || null,
      provider:      'GitSlotPark',
      status:        'completed',
      created_at:    new Date().toISOString(),
    });

    const balanceAfter = toDecimal(user.balance);
    processedTxns.set(transaction_id, { balance_after: balanceAfter });
    pushBalance(req, user.id, balanceAfter);

    return res.json({ status: STATUS.OK, balance: balanceAfter, transaction_id });
  } catch (err) {
    console.error('[GSP /credit]', err.message);
    return res.json({ status: STATUS.INTERNAL_ERROR, msg: 'Internal error' });
  }
});

// ═══════════════════════════════════════════════════════════════════
// POST /api/gsp/refund
// Rollback a bet (round cancelled, timeout, error).
// Body: { token, amount, transaction_id, original_transaction_id, hash }
// ═══════════════════════════════════════════════════════════════════
router.post('/refund', (req, res) => {
  try {
    const { token, amount, transaction_id, original_transaction_id } = req.body;

    if (processedTxns.has(transaction_id)) {
      const cached = processedTxns.get(transaction_id);
      return res.json({ status: STATUS.OK, balance: cached.balance_after, transaction_id });
    }

    // Find the original debit to verify it exists
    const originalTx = db.transactions.find(
      t => t.id === original_transaction_id && t.type === 'bet'
    );
    if (!originalTx)
      return res.json({ status: STATUS.BET_NOT_FOUND, msg: 'Original bet not found' });

    const userId = playerSessions.get(token) || originalTx.player_id;
    const user   = db.findById(userId);
    if (!user)
      return res.json({ status: STATUS.PLAYER_NOT_FOUND, msg: 'Player not found' });

    const refundCents = toCents(amount);
    user.balance += refundCents;

    db.transactions.unshift({
      id:                      transaction_id,
      player_id:               user.id,
      username:                user.username,
      type:                    'refund',
      amount:                  refundCents,
      balance_after:           user.balance,
      original_transaction_id,
      provider:                'GitSlotPark',
      status:                  'completed',
      created_at:              new Date().toISOString(),
    });

    const balanceAfter = toDecimal(user.balance);
    processedTxns.set(transaction_id, { balance_after: balanceAfter });
    pushBalance(req, user.id, balanceAfter);

    return res.json({ status: STATUS.OK, balance: balanceAfter, transaction_id });
  } catch (err) {
    console.error('[GSP /refund]', err.message);
    return res.json({ status: STATUS.INTERNAL_ERROR, msg: 'Internal error' });
  }
});

// ═══════════════════════════════════════════════════════════════════
// POST /api/gsp/freespin
// Free spin win — credit player (no prior debit required).
// Body: { token, amount, transaction_id, game_id, round_id, hash }
// ═══════════════════════════════════════════════════════════════════
router.post('/freespin', (req, res) => {
  try {
    const { token, amount, transaction_id, game_id, round_id } = req.body;

    if (processedTxns.has(transaction_id)) {
      const cached = processedTxns.get(transaction_id);
      return res.json({ status: STATUS.OK, balance: cached.balance_after, transaction_id });
    }

    const userId = playerSessions.get(token);
    if (!userId)
      return res.json({ status: STATUS.INVALID_TOKEN, msg: 'Token not found or expired' });

    const user = db.findById(userId);
    if (!user)
      return res.json({ status: STATUS.PLAYER_NOT_FOUND, msg: 'Player not found' });

    const winCents = toCents(amount);
    user.balance  += winCents;

    db.transactions.unshift({
      id:            transaction_id,
      player_id:     user.id,
      username:      user.username,
      type:          'freespin_win',
      amount:        winCents,
      balance_after: user.balance,
      game_id:       game_id || null,
      round_id:      round_id || null,
      provider:      'GitSlotPark',
      status:        'completed',
      created_at:    new Date().toISOString(),
    });

    const balanceAfter = toDecimal(user.balance);
    processedTxns.set(transaction_id, { balance_after: balanceAfter });
    pushBalance(req, user.id, balanceAfter);

    return res.json({ status: STATUS.OK, balance: balanceAfter, transaction_id });
  } catch (err) {
    console.error('[GSP /freespin]', err.message);
    return res.json({ status: STATUS.INTERNAL_ERROR, msg: 'Internal error' });
  }
});

module.exports = router;
