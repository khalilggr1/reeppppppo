'use strict';
const crypto = require('crypto');
const uuidv4 = () => crypto.randomUUID();
const hash   = pw => crypto.createHash('sha256').update(pw).digest('hex');
const check  = (pw, h) => hash(pw) === h;

const CREATION_RULES = {
  owner: ['super_agent'], super_agent: ['agent'],
  agent: ['cashier'], cashier: ['user'], user: [],
};
const ROLE_LEVEL = { owner:4, super_agent:3, agent:2, cashier:1, user:0 };

const users = [];

const owner = { id:uuidv4(), username:'owner',         password:hash('Admin1234!'), role:'owner',       status:'active', balance:1000000, parentId:null };
const sa1   = { id:uuidv4(), username:'super_ali',     password:hash('Agent1234!'), role:'super_agent', status:'active', balance:0,       parentId:null };
const ag1   = { id:uuidv4(), username:'agent_sara',    password:hash('Agent1234!'), role:'agent',       status:'active', balance:0,       parentId:null };
const ca1   = { id:uuidv4(), username:'cashier_nadia', password:hash('Cash1234!'),  role:'cashier',     status:'active', balance:0,       parentId:null };
const pl1   = { id:uuidv4(), username:'player_karim',  password:hash('Player123!'), role:'user',        status:'active', balance:0,       parentId:null };
const pl2   = { id:uuidv4(), username:'sara_wins',     password:hash('Player123!'), role:'user',        status:'active', balance:0,       parentId:null };

sa1.parentId = owner.id;
ag1.parentId = sa1.id;
ca1.parentId = ag1.id;
pl1.parentId = ca1.id;
pl2.parentId = ca1.id;

users.push(owner, sa1, ag1, ca1, pl1, pl2);
const transactions = [];

const db = {
  users, transactions, CREATION_RULES, ROLE_LEVEL,
  findById:       id  => users.find(u => u.id === id)       || null,
  findByUsername: un  => users.find(u => u.username === un) || null,
  findUserByEmail: () => null,
  canCreate: (actor, target) => (CREATION_RULES[actor]||[]).includes(target),
  getChildren: uid => users.filter(u => u.parentId === uid),
  getDescendants: uid => {
    const res=[]; const stack=[uid]; const seen=new Set();
    while(stack.length){ const c=stack.pop(); if(seen.has(c)) continue; seen.add(c);
      users.filter(u=>u.parentId===c).forEach(u=>{res.push(u);stack.push(u.id);}); }
    return res;
  },
  isDescendant: (ancestorId, targetId) => {
    let cur = users.find(u=>u.id===targetId);
    while(cur){ if(cur.parentId===ancestorId) return true; cur=users.find(u=>u.id===cur.parentId); }
    return false;
  },
  isDirectChild: (parentId, childId) => (users.find(u=>u.id===childId)?.parentId === parentId),
  visibleTo: uid => {
    const me = users.find(u=>u.id===uid);
    if (!me) return [];
    if (me.role==='owner') return users.filter(u=>u.id!==uid);
    return db.getDescendants(uid);
  },
  safe: u => { if(!u)return null; const {password,...s}=u; return s; },
  createUser: ({username,password,role,parentId,balance=0}) => {
    if(!username) throw new Error('Username is required');
    if(db.findByUsername(username)) throw new Error('Username already taken');
    const u={id:uuidv4(),username,password:hash(password),role,status:'active',balance:parseFloat(balance)||0,parentId:parentId||null,created_at:new Date().toISOString()};
    users.push(u); return db.safe(u);
  },
  transfer: ({senderId,receiverId,amount,note=''}) => {
    const sender=users.find(u=>u.id===senderId);
    const receiver=users.find(u=>u.id===receiverId);
    if(!sender) throw new Error('Sender not found');
    if(!receiver) throw new Error('Receiver not found');
    const amt=parseFloat(parseFloat(amount).toFixed(2));
    if(isNaN(amt)||amt<=0) throw new Error('Amount must be greater than 0');
    if(sender.balance<amt) throw new Error(`Insufficient balance. Available: $${sender.balance.toFixed(2)}`);
    sender.balance=parseFloat((sender.balance-amt).toFixed(2));
    receiver.balance=parseFloat((receiver.balance+amt).toFixed(2));
    const txnId='TXN'+Date.now()+Math.floor(Math.random()*1000);
    const now=new Date().toISOString();
    transactions.unshift({id:txnId+'-OUT',txn_group:txnId,player_id:sender.id,username:sender.username,counterpart_id:receiver.id,counterpart_username:receiver.username,type:'credit_out',amount:amt,balance_before:parseFloat((sender.balance+amt).toFixed(2)),balance_after:sender.balance,status:'completed',note,created_at:now});
    transactions.unshift({id:txnId+'-IN',txn_group:txnId,player_id:receiver.id,username:receiver.username,counterpart_id:sender.id,counterpart_username:sender.username,type:'credit_in',amount:amt,balance_before:parseFloat((receiver.balance-amt).toFixed(2)),balance_after:receiver.balance,status:'completed',note,created_at:now});
    return {txn_id:txnId,sender:db.safe(sender),receiver:db.safe(receiver),amount:amt,note,created_at:now};
  },
  getTransactionsFor: (uid,{limit=50,offset=0}={}) => transactions.filter(t=>t.player_id===uid).slice(offset,offset+limit),
  getTransactionsVisible: (uid,{limit=100,offset=0}={}) => {
    const ids=new Set([uid,...db.getDescendants(uid).map(u=>u.id)]);
    const list=transactions.filter(t=>ids.has(t.player_id));
    return {rows:list.slice(offset,offset+limit),total:list.length};
  },
};
module.exports = db;
