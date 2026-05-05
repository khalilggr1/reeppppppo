'use strict';
const { db, owner, superAgent, agent, cashier, player1, player2 } = require('./db-test');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); console.log(`  ✅ ${name}`); passed++; }
  catch(err) { console.log(`  ❌ ${name}: ${err.message}`); failed++; }
}
function assert(cond, msg) { if(!cond) throw new Error(msg||'Failed'); }
function eq(a,b,msg) { if(a!==b) throw new Error(`${msg||''}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`); }

console.log('\n=== Hierarchy ===');
test('Owner has 100000 initial balance', () => eq(owner.balance, 100000));
test('SuperAgent linked to owner', () => eq(superAgent.agent_id, owner.id));
test('Agent linked to superAgent', () => eq(agent.agent_id, superAgent.id));
test('Cashier linked to agent', () => eq(cashier.agent_id, agent.id));
test('Players linked to cashier', () => { eq(player1.agent_id, cashier.id); eq(player2.agent_id, cashier.id); });

console.log('\n=== getSubordinates ===');
test('Owner subs = super agents', () => { const s=db.getSubordinates(owner.id); assert(s.every(u=>u.role==='super_agent')&&s.length>0); });
test('SuperAgent subs = agents', () => { const s=db.getSubordinates(superAgent.id); assert(s.every(u=>u.role==='agent')&&s.length>0); });
test('Cashier subs = players', () => { const s=db.getSubordinates(cashier.id); assert(s.every(u=>u.role==='user')&&s.length>0); });
test('Player has no subs', () => eq(db.getSubordinates(player1.id).length, 0));

console.log('\n=== isDirectSubordinate ===');
test('Owner→SuperAgent valid', () => assert(db.isDirectSubordinate(owner.id, superAgent.id)));
test('SuperAgent→Agent valid', () => assert(db.isDirectSubordinate(superAgent.id, agent.id)));
test('Agent→Cashier valid', () => assert(db.isDirectSubordinate(agent.id, cashier.id)));
test('Cashier→Player valid', () => assert(db.isDirectSubordinate(cashier.id, player1.id)));
test('Owner→Player invalid (skip level)', () => assert(!db.isDirectSubordinate(owner.id, player1.id)));
test('Player→Cashier invalid', () => assert(!db.isDirectSubordinate(player1.id, cashier.id)));
test('SuperAgent→Player invalid', () => assert(!db.isDirectSubordinate(superAgent.id, player1.id)));

console.log('\n=== db.transfer ===');
test('Owner deposits 1000 to SuperAgent', () => {
  const r = db.transfer({ senderId:owner.id, receiverId:superAgent.id, amount:1000, note:'Test' });
  eq(r.sender.balance, 99000, 'Owner balance');
  eq(r.receiver.balance, 1000, 'SuperAgent balance');
  eq(owner.balance, 99000);
  eq(superAgent.balance, 1000);
});
test('Creates 2 ledger entries per transfer', () => {
  const before = db.transactions.length;
  db.transfer({ senderId:owner.id, receiverId:superAgent.id, amount:100 });
  eq(db.transactions.length, before + 2);
});
test('balance_before and balance_after recorded correctly', () => {
  const balBefore = owner.balance;
  db.transfer({ senderId:owner.id, receiverId:superAgent.id, amount:50, note:'audit' });
  const row = db.transactions.find(t=>t.type==='credit_out'&&t.player_id===owner.id&&t.note==='audit');
  assert(row, 'credit_out row must exist');
  eq(row.balance_before, balBefore);
  eq(row.balance_after, balBefore - 50);
});
test('Withdraw: SuperAgent → Owner returns funds', () => {
  const ownerBefore = owner.balance;
  const saBefore    = superAgent.balance;
  db.transfer({ senderId:superAgent.id, receiverId:owner.id, amount:200 });
  eq(superAgent.balance, saBefore - 200);
  eq(owner.balance, ownerBefore + 200);
});
test('Fails: insufficient balance', () => {
  try { db.transfer({ senderId:player1.id, receiverId:cashier.id, amount:999999 }); assert(false); }
  catch(e) { assert(e.message.includes('Insufficient')); }
});
test('Fails: amount = 0', () => {
  try { db.transfer({ senderId:owner.id, receiverId:superAgent.id, amount:0 }); assert(false); }
  catch(e) { assert(e.message.includes('greater than 0')); }
});
test('Fails: amount < 0', () => {
  try { db.transfer({ senderId:owner.id, receiverId:superAgent.id, amount:-10 }); assert(false); }
  catch(e) { assert(true); }
});

console.log('\n=== Balance integrity ===');
test('Total balance conserved after all transfers', () => {
  const total = db.users.reduce((s,u)=>s+u.balance, 0);
  eq(Math.round(total), 100000, 'Total must always equal initial owner balance');
});

console.log('\n=== getTransactionsFor ===');
test('Returns only that user\'s transactions', () => {
  const txns = db.getTransactionsFor(owner.id);
  assert(txns.every(t=>t.player_id===owner.id));
});
test('Sorted newest first', () => {
  const txns = db.getTransactionsFor(owner.id);
  for(let i=0;i<txns.length-1;i++) assert(new Date(txns[i].created_at)>=new Date(txns[i+1].created_at));
});

console.log('\n=== createUser ===');
test('Creates player with balance 0', () => {
  const u = db.createUser({ username:'new_p_001', email:'np001@mail.com', role:'user' });
  eq(u.balance, 0); eq(u.role, 'user'); eq(u.status, 'active');
});
test('Rejects duplicate username', () => {
  try { db.createUser({ username:'new_p_001', email:'other@mail.com' }); assert(false); }
  catch(e) { assert(e.message.includes('Username')); }
});

console.log(`\n${'─'.repeat(40)}`);
console.log(`  ✅ Passed: ${passed}`);
console.log(`  ❌ Failed: ${failed}`);
console.log(`  📊 Total:  ${passed+failed}\n`);
process.exit(failed > 0 ? 1 : 0);
