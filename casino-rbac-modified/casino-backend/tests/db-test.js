// Standalone test version without external deps
'use strict';
const crypto = require('crypto');

const hashPw  = (pw) => crypto.createHash('sha256').update(pw).digest('hex');
const checkPw = (pw, hash) => hashPw(pw) === hash;
const uuidv4  = () => crypto.randomUUID();

// Same logic as db.js but without bcryptjs
const users = [
  { id: uuidv4(), username: 'owner_admin',   role: 'owner',       status: 'active', balance: 100000, agent_id: null },
  { id: uuidv4(), username: 'super_ali',     role: 'super_agent', status: 'active', balance: 0,      agent_id: null },
  { id: uuidv4(), username: 'agent_sara',    role: 'agent',       status: 'active', balance: 0,      agent_id: null },
  { id: uuidv4(), username: 'cashier_nadia', role: 'cashier',     status: 'active', balance: 0,      agent_id: null },
  { id: uuidv4(), username: 'player_karim',  role: 'user',        status: 'active', balance: 0,      agent_id: null },
  { id: uuidv4(), username: 'player_sara',   role: 'user',        status: 'active', balance: 0,      agent_id: null },
];

const [owner, superAgent, agent, cashier, player1, player2] = users;
superAgent.agent_id = owner.id;
agent.agent_id      = superAgent.id;
cashier.agent_id    = agent.id;
player1.agent_id    = cashier.id;
player2.agent_id    = cashier.id;

const transactions = [];

const db = {
  users, transactions,
  findUserById: (id) => users.find(u => u.id === id) || null,
  safeUser: (u) => { const {password,...s}=u; return s; },
  getSubordinates: (userId) => {
    const user = users.find(u => u.id === userId);
    if (!user) return [];
    if (user.role === 'owner') return users.filter(u => u.role === 'super_agent');
    return users.filter(u => u.agent_id === userId);
  },
  isDirectSubordinate: (parentId, childId) => {
    const parent = users.find(u => u.id === parentId);
    if (!parent) return false;
    if (parent.role === 'owner') { const c = users.find(u => u.id === childId); return c && c.role === 'super_agent'; }
    const child = users.find(u => u.id === childId);
    return child && child.agent_id === parentId;
  },
  transfer: ({ senderId, receiverId, amount, note='' }) => {
    const sender   = users.find(u => u.id === senderId);
    const receiver = users.find(u => u.id === receiverId);
    if (!sender)             throw new Error('Sender not found');
    if (!receiver)           throw new Error('Receiver not found');
    if (amount <= 0)         throw new Error('Amount must be greater than 0');
    if (sender.balance < amount) throw new Error(`Insufficient balance. Available: $${sender.balance.toFixed(2)}`);
    const balSenderBefore   = sender.balance;
    const balReceiverBefore = receiver.balance;
    sender.balance   = parseFloat((sender.balance   - amount).toFixed(2));
    receiver.balance = parseFloat((receiver.balance + amount).toFixed(2));
    const txnId = 'TXN' + Date.now() + Math.floor(Math.random()*1000);
    const now   = new Date().toISOString();
    transactions.unshift({ id:txnId+'-OUT', txn_group:txnId, player_id:sender.id,   username:sender.username,   counterpart_username:receiver.username, type:'credit_out', amount, balance_before:balSenderBefore,   balance_after:sender.balance,   status:'completed', note, created_at:now });
    transactions.unshift({ id:txnId+'-IN',  txn_group:txnId, player_id:receiver.id, username:receiver.username, counterpart_username:sender.username,   type:'credit_in',  amount, balance_before:balReceiverBefore, balance_after:receiver.balance, status:'completed', note, created_at:now });
    return { txn_id:txnId, sender:db.safeUser(sender), receiver:db.safeUser(receiver), amount, note, created_at:now };
  },
  getTransactionsFor: (userId, {limit=50,offset=0}={}) => transactions.filter(t=>t.player_id===userId).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(offset,offset+limit),
  createUser: ({username,email,role='user',agent_id=null,balance=0}) => {
    if(users.find(u=>u.username===username)) throw new Error('Username already taken');
    const u={id:uuidv4(),username,email,role,status:'active',balance:parseFloat(balance)||0,agent_id};
    users.push(u); return u;
  },
};

module.exports = { db, owner, superAgent, agent, cashier, player1, player2 };
