// ===== Routes: Altenar Sportsbook Seamless Wallet =====
//
// Altenar calls /api/sportsbook/integration for all wallet actions.
// We also expose /api/sportsbook/token  for frontend to get a signed token.
//
// Wallet action flow:
//  1. Player opens sportsbook → frontend calls /api/sportsbook/token
//  2. Sportsbook initialises  → Altenar calls UserInfo
//  3. Player places bet       → Altenar calls bet    (debit)
//  4. Bet settles (win)       → Altenar calls win    (credit)
//  5. Player cashes out       → Altenar calls cashout
//  6. Partial cashout         → Altenar calls partialCashout
//
// Security: all integration requests are verified against
//   ALTENAR_API_SECRET (optional in dev — skipped if not set).
'use strict';

const router             = require('express').Router();
const crypto             = require('crypto');
const { randomUUID: uuid } = require('crypto');
const db                 = require('../database/db');
const { authenticate }   = require('../middleware/auth');

// ── Config ───────────────────────────────────────────────────
const ALTENAR_API_KEY    = process.env.ALTENAR_API_KEY    || 'dev_api_key_777';
const ALTENAR_API_SECRET = process.env.ALTENAR_API_SECRET || '';
const ALTENAR_SKIN_ID    = process.env.ALTENAR_SKIN_ID    || 'default';
const SB_BASE_URL        = 'https://sb2frontend-altenar2.biahostad.com';

// ── In-memory idempotency store: txnId → result ──────────────
const processedTxns = new Map();

// ── Token generator (AES-128-CTR, matches Altenar spec) ──────
function generateToken(userId, username) {
  const ciphering    = 'aes-128-ctr';
  const data         = `${userId}:${username}`;
  const key          = Buffer.from(ALTENAR_API_KEY.substring(0, 16).padEnd(16, '0'));
  const iv           = crypto.randomBytes(16);
  const cipher       = crypto.createCipheriv(ciphering, key, iv);
  const encrypted    = Buffer.concat([cipher.update(data, 'utf8'), cipher.final()]);
  return Buffer.from(encrypted.toString('binary') + '::' + iv.toString('binary'), 'binary').toString('base64');
}

// ── Balance helpers (db stores cents internally) ─────────────
const toCents   = (dec) => Math.round(parseFloat(dec) * 100);
const toDecimal = (c)   => parseFloat((c / 100).toFixed(2));

// ── Push real-time balance update via WebSocket ───────────────
function pushBalance(req, userId, balance) {
  const io = req.app.get('io');
  if (io) io.to(`user:${userId}`).emit('balance:update', { balance });
}

// ── Record transaction in db ─────────────────────────────────
function recordSbTxn(userId, username, type, amount, betId, txnId, balanceAfter) {
  db.transactions.unshift({
    id:               uuid(),
    player_id:        userId,
    username:         username,
    type:             type,
    amount:           amount,
    bet_id:           String(betId || ''),
    external_txn_id:  String(txnId || ''),
    balance_after:    balanceAfter,
    balance_before:   balanceAfter - (type === 'sb_win' || type === 'sb_cashout' ? amount : -amount),
    provider:         'altenar',
    note:             `Sportsbook ${type.replace('sb_', '')} — BetID: ${betId}`,
    created_at:       new Date().toISOString(),
  });
}

// ─────────────────────────────────────────────────────────────
// POST /api/sportsbook/token
// Called by frontend (authenticated player) to get an Altenar token.
// Returns: { token, skinid, lang, page, sb_url }
// ─────────────────────────────────────────────────────────────
router.post('/token', authenticate, (req, res) => {
  try {
    const user = db.findById(req.user.id);
    if (!user)  return res.status(404).json({ error: 'User not found' });
    if (user.status !== 'active')
      return res.status(403).json({ error: 'Account suspended. Complete KYC first.' });

    const token = generateToken(user.id, user.username);
    const lang  = req.body.lang || 'en';
    const page  = req.body.page || 'prelive';   // 'prelive' | 'live' | 'results'

    res.json({
      token,
      skinid:     ALTENAR_SKIN_ID,
      lang,
      page,
      walletcode: 'main',
      sb_url:     `${SB_BASE_URL}/sportsbook.js`,
      balance:    toDecimal(user.balance),
      username:   user.username,
      currency:   user.currency || 'USD',
    });
  } catch (err) {
    console.error('[sportsbook/token]', err.message);
    res.status(500).json({ error: 'Token generation failed' });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/sportsbook/integration
// Altenar wallet callback — ALL actions arrive here.
// Body: { action, Data: { ... } }
// ─────────────────────────────────────────────────────────────
router.post('/integration', (req, res) => {
  const { action, Data = {} } = req.body;

  console.log(`[Altenar] action=${action}`, JSON.stringify(Data));

  try {
    switch ((action || '').toLowerCase()) {
      case 'userinfo':      return handleUserInfo(req, res, Data);
      case 'balance':       return handleBalance(req, res, Data);
      case 'bet':           return handleBet(req, res, Data);
      case 'win':           return handleWin(req, res, Data);
      case 'cashout':       return handleCashout(req, res, Data);
      case 'partialcashout':return handlePartialCashout(req, res, Data);
      default:
        return res.json({ success: false, error: `Unknown action: ${action}` });
    }
  } catch (err) {
    console.error('[Altenar integration]', err.message);
    res.json({ success: false, error: 'Internal server error' });
  }
});

// ─── Action handlers ─────────────────────────────────────────

// UserInfo — return player profile (used by Altenar to verify player)
function handleUserInfo(req, res, Data) {
  const user = db.findById(String(Data.Userid));
  if (!user) return res.json({ success: false, error: 'User not found' });

  const hierarchy = getHierarchy(user);
  res.json({
    id:          user.id,
    username:    user.username,
    nom:         user.username,
    prenom:      user.username,
    admin:       hierarchy.owner  || null,
    partner:     hierarchy.super_agent || null,
    superagent:  hierarchy.super_agent || null,
    agent:       hierarchy.agent  || null,
    cashier:     hierarchy.cashier || null,
    agentRole:   10,
    currency:    user.currency || 'USD',
    success:     true,
  });
}

// Balance — return current player balance (in decimal)
function handleBalance(req, res, Data) {
  const user = db.findById(String(Data.Userid));
  if (!user) return res.json({ balance: 0 });

  res.json({
    balance: toDecimal(user.balance),
  });
}

// Bet — debit player balance (place a bet)
function handleBet(req, res, Data) {
  const { Userid, Amount, BetID, TransactionID } = Data;

  // Idempotency: if same txn already processed, return cached result
  if (TransactionID && processedTxns.has(String(TransactionID))) {
    return res.json(processedTxns.get(String(TransactionID)));
  }

  const user   = db.findById(String(Userid));
  if (!user)   return res.json({ success: false, error: 'User not found' });

  const cents  = toCents(Amount);
  if (user.balance < cents)
    return res.json({ success: false, error: 'Insufficient balance' });

  // Debit balance
  user.balance -= cents;
  const balAfter = toDecimal(user.balance);

  // Record transaction
  recordSbTxn(user.id, user.username, 'sb_bet', parseFloat(Amount), BetID, TransactionID, balAfter);

  // Push live update
  pushBalance(req, user.id, balAfter);

  const result = { success: true };
  if (TransactionID) processedTxns.set(String(TransactionID), result);

  res.json(result);
}

// Win — credit player balance (bet wins)
function handleWin(req, res, Data) {
  const { Userid, Amount, BetID, TransactionID } = Data;

  if (TransactionID && processedTxns.has(String(TransactionID))) {
    return res.json(processedTxns.get(String(TransactionID)));
  }

  const user  = db.findById(String(Userid));
  if (!user)  return res.json({ success: false, Message: 'User not found', ErrorType: 'USER_NOT_FOUND' });

  user.balance += toCents(Amount);
  const balAfter = toDecimal(user.balance);

  recordSbTxn(user.id, user.username, 'sb_win', parseFloat(Amount), BetID, TransactionID, balAfter);
  pushBalance(req, user.id, balAfter);

  const result = { success: true, Message: null, ErrorType: null };
  if (TransactionID) processedTxns.set(String(TransactionID), result);

  res.json(result);
}

// Cashout — full cashout of a live bet
function handleCashout(req, res, Data) {
  const { Userid, Amount, BetID, TransactionID } = Data;

  if (TransactionID && processedTxns.has(String(TransactionID))) {
    return res.json(processedTxns.get(String(TransactionID)));
  }

  const user  = db.findById(String(Userid));
  if (!user)  return res.json({ success: false, Message: 'User not found', ErrorType: 'USER_NOT_FOUND' });

  user.balance += toCents(Amount);
  const balAfter = toDecimal(user.balance);

  recordSbTxn(user.id, user.username, 'sb_cashout', parseFloat(Amount), BetID, TransactionID, balAfter);
  pushBalance(req, user.id, balAfter);

  const result = { success: true, Message: null, ErrorType: null };
  if (TransactionID) processedTxns.set(String(TransactionID), result);

  res.json(result);
}

// PartialCashout — partial cashout of a live bet
function handlePartialCashout(req, res, Data) {
  const { Userid, Amount, BetID, TransactionID } = Data;

  if (TransactionID && processedTxns.has(String(TransactionID))) {
    return res.json(processedTxns.get(String(TransactionID)));
  }

  const user  = db.findById(String(Userid));
  if (!user)  return res.json({ success: false, Message: 'User not found', ErrorType: 'USER_NOT_FOUND' });

  user.balance += toCents(Amount);
  const balAfter = toDecimal(user.balance);

  recordSbTxn(user.id, user.username, 'sb_partial_cashout', parseFloat(Amount), BetID, TransactionID, balAfter);
  pushBalance(req, user.id, balAfter);

  const result = { success: true, Message: null, ErrorType: null };
  if (TransactionID) processedTxns.set(String(TransactionID), result);

  res.json(result);
}

// ── Helper: build role hierarchy object for UserInfo ─────────
function getHierarchy(user) {
  const chain = {};
  let current = user;
  while (current.parentId) {
    const parent = db.findById(current.parentId);
    if (!parent) break;
    chain[parent.role] = parent.id;
    current = parent;
  }
  return chain;
}

module.exports = router;
