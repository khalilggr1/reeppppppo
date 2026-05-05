// ===== 777Casino — Database (Single Source of Truth) =====
// Rules:
//   - NO email anywhere — username + password only
//   - parentId defines hierarchy: owner → super_agent → agent → cashier → user
//   - ALL balance moves go through db.transfer() — nowhere else
//   - No user can give more than their own balance
'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const uuidv4 = () => crypto.randomUUID();
const hash   = pw  => bcrypt.hashSync(pw, 10);

// ─────────────────────────────────────────────────────────────
//  ROLE RULES
// ─────────────────────────────────────────────────────────────
// Who can create whom
const CREATION_RULES = {
  owner:       ['super_agent', 'agent', 'cashier', 'user'], // owner can create all roles
  super_agent: ['agent', 'cashier', 'user'],                // super_agent → agent, cashier, player
  agent:       ['cashier', 'user'],                         // agent → cashier, player
  cashier:     ['user'],                                    // cashier → player ONLY
  user:        [],                                          // players cannot create anyone
};

// Role levels for comparisons
const ROLE_LEVEL = { owner: 4, super_agent: 3, agent: 2, cashier: 1, user: 0 };

// ─────────────────────────────────────────────────────────────
//  USERS  (the only source of truth for balances)
// ─────────────────────────────────────────────────────────────
const users = [];

// Owner — single, fixed, no parentId
const owner = {
  id:         uuidv4(),
  username:   'owner',
  password:   hash('Admin1234!'),
  role:       'owner',
  status:     'active',
  balance:    1000000,
  parentId:   null,          // owner has no parent
  created_at: '2024-01-01T00:00:00.000Z',
};
users.push(owner);

// Demo super_agent
const sa1 = {
  id:         uuidv4(),
  username:   'super_ali',
  password:   hash('Agent1234!'),
  role:       'super_agent',
  status:     'active',
  balance:    0,
  parentId:   owner.id,
  created_at: '2024-01-05T00:00:00.000Z',
};
users.push(sa1);

// Demo agent
const ag1 = {
  id:         uuidv4(),
  username:   'agent_sara',
  password:   hash('Agent1234!'),
  role:       'agent',
  status:     'active',
  balance:    0,
  parentId:   sa1.id,
  created_at: '2024-01-10T00:00:00.000Z',
};
users.push(ag1);

// Demo cashier
const ca1 = {
  id:         uuidv4(),
  username:   'cashier_nadia',
  password:   hash('Cash1234!'),
  role:       'cashier',
  status:     'active',
  balance:    0,
  parentId:   ag1.id,
  created_at: '2024-01-12T00:00:00.000Z',
};
users.push(ca1);

// Demo players
[
  { username:'player_karim',  password:'Player123!', balance:0 },
  { username:'sara_wins',     password:'Player123!', balance:0 },
  { username:'lucky_ahmed',   password:'Player123!', balance:0 },
].forEach(p => {
  users.push({
    id:         uuidv4(),
    username:   p.username,
    password:   hash(p.password),
    role:       'user',
    status:     'active',
    balance:    p.balance,
    parentId:   ca1.id,
    created_at: '2024-02-01T00:00:00.000Z',
  });
});

// ─────────────────────────────────────────────────────────────
//  TRANSACTIONS  — append-only ledger
// ─────────────────────────────────────────────────────────────
const transactions = [];

// ─────────────────────────────────────────────────────────────
//  OTHER TABLES  (games, bonuses, providers, settings)
// ─────────────────────────────────────────────────────────────
const games = [
  { id: uuidv4(), name:'Sweet Bonanza',     provider:'Pragmatic Play', category:'slots', rtp:96.5, status:'active' },
  { id: uuidv4(), name:'Gates of Olympus',  provider:'Pragmatic Play', category:'slots', rtp:96.5, status:'active' },
  { id: uuidv4(), name:'Lightning Roulette',provider:'Evolution',      category:'live',  rtp:97.3, status:'active' },
  { id: uuidv4(), name:'Crazy Time',        provider:'Evolution',      category:'live',  rtp:96.1, status:'active' },
  { id: uuidv4(), name:'Starburst',         provider:'NetEnt',         category:'slots', rtp:96.1, status:'active' },
];

const bonuses = [
  { id: uuidv4(), name:'Welcome Bonus',    type:'deposit_match', value:'100%', max_amount:500,  wagering:30, claims:0, status:'active' },
  { id: uuidv4(), name:'Free Spins Friday',type:'free_spins',    value:'50',   max_amount:null, wagering:20, claims:0, status:'active' },
];

const providers = [
  { id: uuidv4(), name:'Pragmatic Play',   category:'Slots + Live', games_count:120, api_version:'v3', status:'active' },
  { id: uuidv4(), name:'Evolution Gaming', category:'Live Casino',  games_count:45,  api_version:'v2', status:'active' },
];

const settings = {
  platform_name: '777Casino Pro',
  currency:      'USD',
  min_transfer:  1,
};

// ─────────────────────────────────────────────────────────────
//  DB API
// ─────────────────────────────────────────────────────────────
const db = {

  users, transactions, games, bonuses, providers, settings,
  ROLE_LEVEL, CREATION_RULES,

  // ── Finders ───────────────────────────────────────────────
  findById:        id       => users.find(u => u.id === id)                                   || null,
  findByUsername:  username => users.find(u => u.username === username)                       || null,
  // Legacy alias used by some old routes
  findUserById:        id       => db.findById(id),
  findUserByUsername:  username => db.findByUsername(username),
  findUserByEmail:     ()       => null,   // email removed — always returns null
  getPlayers:          ()       => users.filter(u => u.role === 'user'),

  // Strip password before sending to client
  safe: u => {
    if (!u) return null;
    const { password, ...s } = u;
    return s;
  },

  // ── Hierarchy helpers ─────────────────────────────────────

  // Get all direct children (parentId === userId)
  getChildren: userId => users.filter(u => u.parentId === userId),

  // Get ALL descendants (any depth) — used by owner + filtered views
  getDescendants: userId => {
    const result = [];
    const stack  = [userId];
    const visited = new Set();
    while (stack.length) {
      const cur = stack.pop();
      if (visited.has(cur)) continue;
      visited.add(cur);
      const children = users.filter(u => u.parentId === cur);
      children.forEach(c => { result.push(c); stack.push(c.id); });
    }
    return result;
  },

  // Check if target is anywhere under ancestor
  isDescendant: (ancestorId, targetId) => {
    let cur = users.find(u => u.id === targetId);
    while (cur) {
      if (cur.parentId === ancestorId) return true;
      cur = users.find(u => u.id === cur.parentId);
    }
    return false;
  },

  // Check if target is a direct child of parent
  isDirectChild: (parentId, childId) => {
    const child = users.find(u => u.id === childId);
    return child?.parentId === parentId;
  },

  // ── Tree builder ──────────────────────────────────────────
  // Returns a nested tree rooted at userId.
  // Each node: { ...safeUserFields, children: [...] }
  buildTree: (userId) => {
    const user = db.findById(userId);
    if (!user) return null;
    const children = db.getChildren(userId)
      .map(child => db.buildTree(child.id));
    return { ...db.safe(user), children };
  },

  // Can `actorRole` create a user with `targetRole`?
  canCreate: (actorRole, targetRole) =>
    (CREATION_RULES[actorRole] || []).includes(targetRole),

  // ── Visible users per role ────────────────────────────────
  // Returns all users the logged-in user is allowed to see
  visibleTo: (userId) => {
    const me = db.findById(userId);
    if (!me) return [];
    if (me.role === 'owner') return users.filter(u => u.id !== userId);
    return db.getDescendants(userId);
  },

  // ── Create user — no email, username unique ───────────────
  createUser: ({ username, password, role, parentId, balance = 0 }) => {
    if (!username)                          throw new Error('Username is required');
    if (!password || password.length < 4)   throw new Error('Password must be at least 4 characters');
    if (db.findByUsername(username))        throw new Error('Username already taken');

    const newUser = {
      id:         uuidv4(),
      username:   username.trim(),
      password:   bcrypt.hashSync(password, 10),
      role,
      status:     'active',
      balance:    parseFloat(balance) || 0,
      parentId:   parentId || null,
      created_at: new Date().toISOString(),
    };
    users.push(newUser);
    return db.safe(newUser);
  },

  // ── THE ONLY WAY TO MOVE BALANCE ─────────────────────────
  // Both sides are updated atomically. Throws on any error.
  transfer: ({ senderId, receiverId, amount, note = '' }) => {
    const sender   = users.find(u => u.id === senderId);
    const receiver = users.find(u => u.id === receiverId);

    if (!sender)               throw new Error('Sender not found');
    if (!receiver)             throw new Error('Receiver not found');

    const amt = parseFloat(parseFloat(amount).toFixed(2));
    if (isNaN(amt) || amt <= 0)     throw new Error('Amount must be greater than 0');
    if (sender.balance < amt)       throw new Error(`Insufficient balance. You have $${sender.balance.toFixed(2)}`);

    // Atomic update
    sender.balance   = parseFloat((sender.balance   - amt).toFixed(2));
    receiver.balance = parseFloat((receiver.balance + amt).toFixed(2));

    // Ledger
    const txnId = 'TXN' + Date.now() + Math.floor(Math.random() * 1000);
    const now   = new Date().toISOString();

    transactions.unshift({
      id:           txnId + '-OUT',
      txn_group:    txnId,
      player_id:    sender.id,
      username:     sender.username,
      role:         sender.role,
      counterpart_id:       receiver.id,
      counterpart_username: receiver.username,
      counterpart_role:     receiver.role,
      type:         'credit_out',
      amount:       amt,
      balance_before: parseFloat((sender.balance + amt).toFixed(2)),
      balance_after:  sender.balance,
      status:       'completed',
      note,
      created_at:   now,
    });

    transactions.unshift({
      id:           txnId + '-IN',
      txn_group:    txnId,
      player_id:    receiver.id,
      username:     receiver.username,
      role:         receiver.role,
      counterpart_id:       sender.id,
      counterpart_username: sender.username,
      counterpart_role:     sender.role,
      type:         'credit_in',
      amount:       amt,
      balance_before: parseFloat((receiver.balance - amt).toFixed(2)),
      balance_after:  receiver.balance,
      status:       'completed',
      note,
      created_at:   now,
    });

    return {
      txn_id:     txnId,
      sender:     db.safe(sender),
      receiver:   db.safe(receiver),
      amount:     amt,
      note,
      created_at: now,
    };
  },

  // ── Transaction queries ───────────────────────────────────
  getTransactionsFor: (userId, { limit = 50, offset = 0 } = {}) =>
    transactions
      .filter(t => t.player_id === userId)
      .slice(offset, offset + limit),

  getAllTransactions: ({ limit = 100, offset = 0, userId } = {}) => {
    let list = [...transactions];
    if (userId) list = list.filter(t => t.player_id === userId);
    return { rows: list.slice(offset, offset + limit), total: list.length };
  },

  // Get all transactions visible to a user (their own + all descendants)
  getTransactionsVisible: (userId, opts = {}) => {
    const me   = db.findById(userId);
    if (!me) return { rows: [], total: 0 };
    const desc = db.getDescendants(userId).map(u => u.id);
    const ids  = new Set([userId, ...desc]);
    const { limit = 100, offset = 0, type } = opts;
    let list = transactions.filter(t => ids.has(t.player_id));
    if (type) list = list.filter(t => t.type === type);
    return { rows: list.slice(offset, offset + limit), total: list.length };
  },

  // Compatibility aliases used by old routes
  getSubordinates:     userId => db.getChildren(userId),
  isDirectSubordinate: (parentId, childId) => db.isDirectChild(parentId, childId),
  safeUser:            u => db.safe(u),
};

module.exports = db;
