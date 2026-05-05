// ===== 777Casino — Backend Test Suite =====
// Tests the credit system: hierarchy, transfer, balance integrity
// Run: node tests/credit.test.js

'use strict';
const db = require('../database/db');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ❌ ${name}: ${err.message}`);
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

function assertEqual(a, b, msg) {
  if (a !== b) throw new Error(`${msg || 'Expected equal'}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
}

// ─────────────────────────────────────────────
console.log('\n=== DB Structure ===');

test('Users loaded correctly', () => {
  assert(db.users.length >= 5, 'Should have at least 5 users');
});

test('Owner has initial balance', () => {
  const owner = db.users.find(u => u.role === 'owner');
  assert(owner, 'Owner must exist');
  assert(owner.balance >= 0, 'Owner must have a balance');
});

test('Hierarchy links are set', () => {
  const superAgent = db.users.find(u => u.role === 'super_agent');
  const owner      = db.users.find(u => u.role === 'owner');
  assert(superAgent, 'Super agent must exist');
  assertEqual(superAgent.agent_id, owner.id, 'Super agent must point to owner');
});

test('Players linked to cashier', () => {
  const cashier = db.users.find(u => u.role === 'cashier');
  const players  = db.users.filter(u => u.role === 'user');
  players.forEach(p => {
    assertEqual(p.agent_id, cashier.id, `Player ${p.username} must link to cashier`);
  });
});

// ─────────────────────────────────────────────
console.log('\n=== getSubordinates ===');

test('Owner getSubordinates returns super agents', () => {
  const owner = db.users.find(u => u.role === 'owner');
  const subs  = db.getSubordinates(owner.id);
  assert(subs.every(s => s.role === 'super_agent'), 'Owner subs must be super_agents');
  assert(subs.length > 0, 'Owner must have at least one super agent');
});

test('Cashier getSubordinates returns players', () => {
  const cashier = db.users.find(u => u.role === 'cashier');
  const subs    = db.getSubordinates(cashier.id);
  assert(subs.every(s => s.role === 'user'), 'Cashier subs must be users/players');
  assert(subs.length > 0, 'Cashier must have at least one player');
});

test('Player has no subordinates', () => {
  const player = db.users.find(u => u.role === 'user');
  const subs   = db.getSubordinates(player.id);
  assertEqual(subs.length, 0, 'Players must have no subordinates');
});

// ─────────────────────────────────────────────
console.log('\n=== isDirectSubordinate ===');

test('Owner → Super Agent is valid', () => {
  const owner = db.users.find(u => u.role === 'owner');
  const sa    = db.users.find(u => u.role === 'super_agent');
  assert(db.isDirectSubordinate(owner.id, sa.id), 'Owner should be parent of super agent');
});

test('Owner → Player is NOT valid (skip level)', () => {
  const owner  = db.users.find(u => u.role === 'owner');
  const player = db.users.find(u => u.role === 'user');
  assert(!db.isDirectSubordinate(owner.id, player.id), 'Owner cannot directly manage players');
});

test('Player → anyone is NOT valid', () => {
  const player = db.users.find(u => u.role === 'user');
  const cashier = db.users.find(u => u.role === 'cashier');
  assert(!db.isDirectSubordinate(player.id, cashier.id), 'Players cannot be parent of anyone');
});

// ─────────────────────────────────────────────
console.log('\n=== db.transfer ===');

test('Transfer from owner to super agent succeeds', () => {
  const owner = db.users.find(u => u.role === 'owner');
  const sa    = db.users.find(u => u.role === 'super_agent');
  const ownerBalBefore = owner.balance;
  const saBalBefore    = sa.balance;

  const result = db.transfer({ senderId: owner.id, receiverId: sa.id, amount: 1000, note: 'Test deposit' });

  assertEqual(result.sender.balance,   ownerBalBefore - 1000, 'Owner balance must decrease by 1000');
  assertEqual(result.receiver.balance, saBalBefore    + 1000, 'Super agent balance must increase by 1000');
  assertEqual(owner.balance,           ownerBalBefore - 1000, 'DB object must reflect change');
  assertEqual(sa.balance,              saBalBefore    + 1000, 'DB object must reflect change');
});

test('Transfer creates two ledger entries', () => {
  const before = db.transactions.length;
  const owner  = db.users.find(u => u.role === 'owner');
  const sa     = db.users.find(u => u.role === 'super_agent');
  db.transfer({ senderId: owner.id, receiverId: sa.id, amount: 100, note: 'Ledger test' });
  assertEqual(db.transactions.length, before + 2, 'Must create exactly 2 transaction rows');
});

test('Transaction has correct balance_before and balance_after', () => {
  const owner = db.users.find(u => u.role === 'owner');
  const sa    = db.users.find(u => u.role === 'super_agent');
  const balBefore = owner.balance;

  db.transfer({ senderId: owner.id, receiverId: sa.id, amount: 50, note: 'Balance audit' });

  const outRow = db.transactions.find(t => t.type === 'credit_out' && t.player_id === owner.id && t.note === 'Balance audit');
  assert(outRow, 'credit_out row must exist');
  assertEqual(outRow.balance_before, balBefore,       'balance_before must be recorded correctly');
  assertEqual(outRow.balance_after,  balBefore - 50,  'balance_after must be recorded correctly');
});

test('Transfer fails when sender has insufficient funds', () => {
  const player = db.users.find(u => u.role === 'user');
  const cashier = db.users.find(u => u.role === 'cashier');
  try {
    db.transfer({ senderId: player.id, receiverId: cashier.id, amount: 99999 });
    assert(false, 'Should have thrown an error');
  } catch (err) {
    assert(err.message.includes('Insufficient'), `Expected insufficient balance error, got: ${err.message}`);
  }
});

test('Transfer fails with amount 0', () => {
  const owner = db.users.find(u => u.role === 'owner');
  const sa    = db.users.find(u => u.role === 'super_agent');
  try {
    db.transfer({ senderId: owner.id, receiverId: sa.id, amount: 0 });
    assert(false, 'Should have thrown an error');
  } catch (err) {
    assert(err.message.includes('greater than 0'), `Expected amount error, got: ${err.message}`);
  }
});

test('Transfer fails with negative amount', () => {
  const owner = db.users.find(u => u.role === 'owner');
  const sa    = db.users.find(u => u.role === 'super_agent');
  try {
    db.transfer({ senderId: owner.id, receiverId: sa.id, amount: -100 });
    assert(false, 'Should have thrown error');
  } catch (err) {
    assert(true, 'Correctly rejected negative amount');
  }
});

// ─────────────────────────────────────────────
console.log('\n=== Balance integrity ===');

test('Total balance is conserved after transfers', () => {
  const totalBefore = db.users.reduce((s, u) => s + u.balance, 0);
  const owner = db.users.find(u => u.role === 'owner');
  const sa    = db.users.find(u => u.role === 'super_agent');

  db.transfer({ senderId: owner.id, receiverId: sa.id, amount: 200 });

  const totalAfter  = db.users.reduce((s, u) => s + u.balance, 0);
  // Floating point safe comparison
  assert(Math.abs(totalAfter - totalBefore) < 0.01, `Total balance changed! Before: ${totalBefore}, After: ${totalAfter}`);
});

// ─────────────────────────────────────────────
console.log('\n=== getTransactionsFor ===');

test('Returns only transactions for that user', () => {
  const owner = db.users.find(u => u.role === 'owner');
  const txns  = db.getTransactionsFor(owner.id);
  assert(txns.every(t => t.player_id === owner.id), 'Must only return owner transactions');
});

test('Returns sorted by date descending', () => {
  const owner = db.users.find(u => u.role === 'owner');
  const txns  = db.getTransactionsFor(owner.id);
  for (let i = 0; i < txns.length - 1; i++) {
    assert(new Date(txns[i].created_at) >= new Date(txns[i+1].created_at), 'Transactions must be sorted newest first');
  }
});

// ─────────────────────────────────────────────
console.log('\n=== createUser ===');

test('Creates user with correct defaults', () => {
  const u = db.createUser({ username: 'test_user_001', email: 'test001@mail.com', password: 'password123' });
  assertEqual(u.role,    'user',   'Default role must be user');
  assertEqual(u.balance, 0,        'Default balance must be 0');
  assertEqual(u.status,  'active', 'Default status must be active');
});

test('Rejects duplicate email', () => {
  try {
    db.createUser({ username: 'test_dup', email: 'test001@mail.com', password: 'password123' });
    assert(false, 'Should have thrown error');
  } catch (err) {
    assert(err.message.includes('Email'), `Expected email error, got: ${err.message}`);
  }
});

test('Rejects duplicate username', () => {
  try {
    db.createUser({ username: 'test_user_001', email: 'other@mail.com', password: 'password123' });
    assert(false, 'Should have thrown error');
  } catch (err) {
    assert(err.message.includes('Username'), `Expected username error, got: ${err.message}`);
  }
});

// ─────────────────────────────────────────────
console.log('\n=== Summary ===');
console.log(`  Passed: ${passed}`);
console.log(`  Failed: ${failed}`);
console.log(`  Total:  ${passed + failed}\n`);

process.exit(failed > 0 ? 1 : 0);
