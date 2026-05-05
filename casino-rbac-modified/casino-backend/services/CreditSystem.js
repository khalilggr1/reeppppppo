// ===== 777Casino — Credit System (Hierarchical) =====
// Owner → Super Agent → Agent → Cashier → Player
// Each level can deposit/withdraw to the level directly below them

const db = require('../database/db');

// ── Role hierarchy ────────────────────────────────────────────
const ROLE_LEVEL = {
  owner:       5,
  super_agent: 4,
  agent:       3,
  cashier:     2,
  user:        1,
};

const ROLE_BELOW = {
  owner:       'super_agent',
  super_agent: 'agent',
  agent:       'cashier',
  cashier:     'user',
};

const ROLE_ABOVE = {
  super_agent: 'owner',
  agent:       'super_agent',
  cashier:     'agent',
  user:        'cashier',
};

// ── Credit transfer ───────────────────────────────────────────
async function transfer({ fromId, toId, amount, type, note = '' }) {
  const from = db.findById(fromId);
  const to   = db.findById(toId);

  if (!from) throw new Error('Sender not found');
  if (!to)   throw new Error('Recipient not found');

  const amt = parseFloat(amount);
  if (isNaN(amt) || amt <= 0) throw new Error('Invalid amount');

  // Validate hierarchy: sender must be exactly ONE level above recipient
  const fromLevel = ROLE_LEVEL[from.role];
  const toLevel   = ROLE_LEVEL[to.role];

  if (fromLevel - toLevel !== 1)
    throw new Error(`${from.role} can only transfer to ${ROLE_BELOW[from.role]}. Cannot transfer to ${to.role}`);

  if (type === 'deposit') {
    // From → To: sender gives credits
    if (from.balance < amt)
      throw new Error(`Insufficient balance. Available: $${from.balance.toFixed(2)}`);
    from.balance -= amt;
    to.balance   += amt;
  } else if (type === 'withdrawal') {
    // To → From: sender takes credits back
    if (to.balance < amt)
      throw new Error(`${to.username} has insufficient balance. Available: $${to.balance.toFixed(2)}`);
    to.balance   -= amt;
    from.balance += amt;
  } else {
    throw new Error('type must be deposit or withdrawal');
  }

  // Record transaction for both parties
  const txnId = '#' + Math.floor(Math.random() * 900000 + 100000);
  const now   = new Date().toISOString();

  const txnOut = {
    id:          txnId + '-OUT',
    player_id:   from.id,
    player:      from.username,
    counterpart: to.username,
    type:        type === 'deposit' ? 'credit_out' : 'credit_in',
    amount:      amt,
    method:      'internal',
    status:      'completed',
    note:        note || `${type === 'deposit' ? 'Sent to' : 'Received from'} ${to.username}`,
    created_at:  now,
  };

  const txnIn = {
    id:          txnId + '-IN',
    player_id:   to.id,
    player:      to.username,
    counterpart: from.username,
    type:        type === 'deposit' ? 'credit_in' : 'credit_out',
    amount:      amt,
    method:      'internal',
    status:      'completed',
    note:        note || `${type === 'deposit' ? 'Received from' : 'Sent to'} ${from.username}`,
    created_at:  now,
  };

  db.transactions.unshift(txnIn);
  db.transactions.unshift(txnOut);

  return {
    transaction_id: txnId,
    from:    { id: from.id, username: from.username, role: from.role, new_balance: from.balance },
    to:      { id: to.id,   username: to.username,   role: to.role,   new_balance: to.balance   },
    amount:  amt,
    type,
  };
}

// ── Get subordinates (users directly below me) ────────────────
function getSubordinates(userId) {
  const user     = db.findById(userId);
  if (!user) return [];
  const roleBelow = ROLE_BELOW[user.role];
  if (!roleBelow) return [];
  return db.getSubordinatesOf ? db.getSubordinatesOf(userId) : db.users.filter(u => u.role === roleBelow && (u.parentId === userId || user.role === 'owner'));
}

// ── Get my manager (user directly above me) ───────────────────
function getManager(userId) {
  const user = db.findById(userId);
  if (!user || !user.parentId) return null;
  return db.findById(user.parentId);
}

// ── Get full downline tree ─────────────────────────────────────
function getDownline(userId, depth = 0) {
  if (depth > 4) return [];
  const subs = getSubordinates(userId);
  return subs.map(s => ({
    ...s,
    password: undefined,
    children: getDownline(s.id, depth + 1),
  }));
}

module.exports = { transfer, getSubordinates, getManager, getDownline, ROLE_BELOW, ROLE_ABOVE, ROLE_LEVEL };
