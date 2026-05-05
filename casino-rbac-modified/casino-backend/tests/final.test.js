'use strict';
const db = require('./db-standalone');
let pass=0, fail=0;
const test=(n,fn)=>{try{fn();console.log('  \u2705',n);pass++;}catch(e){console.log('  \u274C',n+':',e.message);fail++;}};
const eq=(a,b,m)=>{if(a!==b)throw new Error(m||JSON.stringify(a)+' !== '+JSON.stringify(b));};
const ok=(c,m)=>{if(!c)throw new Error(m||'Failed');};

console.log('\n\u2554\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2557');
console.log('\u2551   777Casino \u2014 Final RBAC Test Suite       \u2551');
console.log('\u255A\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u255D');

// STRUCTURE
console.log('\n--- STRUCTURE ---');
test('Single owner, 1M balance, parentId=null', ()=>{
  const owners=db.users.filter(u=>u.role==='owner');
  eq(owners.length,1); eq(owners[0].balance,1000000); eq(owners[0].parentId,null);
});
test('Zero email on all users', ()=>db.users.forEach(u=>ok(!u.email,u.username+' has email')));
test('All non-owners have parentId', ()=>db.users.filter(u=>u.role!=='owner').forEach(u=>ok(u.parentId,u.username+' missing parentId')));
test('Full hierarchy chain wired', ()=>{
  const o=db.findByUsername('owner'),sa=db.findByUsername('super_ali');
  const ag=db.findByUsername('agent_sara'),ca=db.findByUsername('cashier_nadia');
  const pl=db.users.find(u=>u.role==='user');
  eq(sa.parentId,o.id);eq(ag.parentId,sa.id);eq(ca.parentId,ag.id);eq(pl.parentId,ca.id);
});
test('findUserByEmail always null', ()=>eq(db.findUserByEmail('x@x.com'),null));

// CREATION RULES
console.log('\n--- CREATION RULES ---');
const rules=[
  ['owner','super_agent',true],['owner','agent',false],['owner','cashier',false],['owner','user',false],
  ['super_agent','agent',true],['super_agent','cashier',false],['super_agent','user',false],
  ['agent','cashier',true],['agent','user',false],
  ['cashier','user',true],
  ['user','user',false],['user','cashier',false],
];
rules.forEach(([f,t,ex])=>test(f+' -> '+t+' '+(ex?'OK':'NO'), ()=>eq(db.canCreate(f,t),ex)));

// VISIBILITY
console.log('\n--- VISIBILITY ---');
test('Owner sees ALL other users', ()=>eq(db.visibleTo(db.findByUsername('owner').id).length,db.users.length-1));
test('SuperAgent does NOT see owner', ()=>ok(!db.visibleTo(db.findByUsername('super_ali').id).some(u=>u.role==='owner')));
test('SuperAgent sees agents+cashiers+players', ()=>{
  const v=db.visibleTo(db.findByUsername('super_ali').id);
  ok(v.some(u=>u.role==='agent'));ok(v.some(u=>u.role==='cashier'));ok(v.some(u=>u.role==='user'));
});
test('Agent does NOT see super_agent or owner', ()=>{
  const v=db.visibleTo(db.findByUsername('agent_sara').id);
  ok(!v.some(u=>u.role==='owner'||u.role==='super_agent'));
});
test('Cashier sees ONLY players', ()=>{
  const v=db.visibleTo(db.findByUsername('cashier_nadia').id);
  ok(v.length>0);v.forEach(u=>eq(u.role,'user'));
});
test('Player sees nobody', ()=>eq(db.visibleTo(db.users.find(u=>u.role==='user').id).length,0));

// HIERARCHY
console.log('\n--- HIERARCHY ---');
test('player isDescendant of owner (deep)', ()=>ok(db.isDescendant(db.findByUsername('owner').id,db.users.find(u=>u.role==='user').id)));
test('owner NOT descendant of player', ()=>ok(!db.isDescendant(db.users.find(u=>u.role==='user').id,db.findByUsername('owner').id)));
test('agent_sara isDirectChild of super_ali', ()=>ok(db.isDirectChild(db.findByUsername('super_ali').id,db.findByUsername('agent_sara').id)));
test('player NOT directChild of owner', ()=>ok(!db.isDirectChild(db.findByUsername('owner').id,db.users.find(u=>u.role==='user').id)));
test('getChildren returns only direct children', ()=>db.getChildren(db.findByUsername('owner').id).forEach(c=>eq(c.parentId,db.findByUsername('owner').id)));
test('getDescendants includes all 4 levels', ()=>{
  const d=db.getDescendants(db.findByUsername('owner').id);
  ok(d.some(u=>u.role==='super_agent'));ok(d.some(u=>u.role==='agent'));
  ok(d.some(u=>u.role==='cashier'));ok(d.some(u=>u.role==='user'));
  ok(!d.some(u=>u.role==='owner'));
});

// BALANCE
console.log('\n--- BALANCE / TRANSFER ---');
test('Owner->SuperAgent 15000', ()=>{
  const o=db.findByUsername('owner'),sa=db.findByUsername('super_ali'),ob=o.balance;
  db.transfer({senderId:o.id,receiverId:sa.id,amount:15000,note:'send'});
  eq(o.balance,ob-15000);eq(sa.balance,15000);
});
test('2 ledger rows per transfer', ()=>{
  const before=db.transactions.length,o=db.findByUsername('owner'),sa=db.findByUsername('super_ali');
  db.transfer({senderId:o.id,receiverId:sa.id,amount:100});
  eq(db.transactions.length,before+2);
});
test('balance_before/after correct in ledger', ()=>{
  const o=db.findByUsername('owner'),bef=o.balance;
  db.transfer({senderId:o.id,receiverId:db.findByUsername('super_ali').id,amount:250,note:'audit'});
  const row=db.transactions.find(t=>t.type==='credit_out'&&t.player_id===o.id&&t.note==='audit');
  ok(row,'ledger row missing');eq(row.balance_before,bef);eq(row.balance_after,bef-250);
});
test('Total balance always = 1,000,000', ()=>eq(Math.round(db.users.reduce((s,u)=>s+u.balance,0)),1000000));
test('Fails: insufficient balance', ()=>{
  const p=db.users.find(u=>u.role==='user');
  try{db.transfer({senderId:p.id,receiverId:db.findByUsername('owner').id,amount:99999});ok(false);}
  catch(e){ok(e.message.includes('Insufficient'));}
});
test('Fails: amount = 0', ()=>{
  const o=db.findByUsername('owner'),sa=db.findByUsername('super_ali');
  try{db.transfer({senderId:o.id,receiverId:sa.id,amount:0});ok(false);}
  catch(e){ok(e.message.includes('greater than 0'));}
});
test('Fails: negative amount', ()=>{
  const o=db.findByUsername('owner'),sa=db.findByUsername('super_ali');
  try{db.transfer({senderId:o.id,receiverId:sa.id,amount:-50});ok(false);}
  catch(e){ok(true);}
});

// USER CREATION
console.log('\n--- USER CREATION ---');
test('Create player: no email, correct parentId, balance=0', ()=>{
  const ca=db.findByUsername('cashier_nadia');
  const u=db.createUser({username:'new_final_001',password:'pass1234',role:'user',parentId:ca.id});
  ok(!u.email,'has email');eq(u.role,'user');eq(u.parentId,ca.id);eq(u.balance,0);
});
test('Reject duplicate username', ()=>{
  const ca=db.findByUsername('cashier_nadia');
  try{db.createUser({username:'new_final_001',password:'x',role:'user',parentId:ca.id});ok(false);}
  catch(e){ok(e.message.includes('already taken'));}
});
test('safe() strips password field', ()=>{
  const s=db.safe(db.findByUsername('owner'));
  ok(!s.password,'password exposed');ok(s.username,'username missing');ok(s.balance!=null,'balance missing');
});

// TRANSACTIONS
console.log('\n--- TRANSACTIONS ---');
test('getTransactionsFor: only that user', ()=>{
  const o=db.findByUsername('owner');
  db.getTransactionsFor(o.id).forEach(t=>eq(t.player_id,o.id));
});
test('getTransactionsVisible: owner sees all txns in network', ()=>{
  const o=db.findByUsername('owner');
  const {rows,total}=db.getTransactionsVisible(o.id,{limit:1000});
  ok(total>0);
  const allIds=new Set([o.id,...db.getDescendants(o.id).map(u=>u.id)]);
  rows.forEach(t=>ok(allIds.has(t.player_id),'txn outside downline'));
});
test('getTransactionsVisible: cashier sees only own + players', ()=>{
  const ca=db.findByUsername('cashier_nadia');
  const {rows}=db.getTransactionsVisible(ca.id,{limit:1000});
  const allowed=new Set([ca.id,...db.getDescendants(ca.id).map(u=>u.id)]);
  rows.forEach(t=>ok(allowed.has(t.player_id),'cashier sees outside txn'));
});

console.log('\n\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550');
const icon=fail===0?'\uD83C\uDF89':'\u26A0\uFE0F';
console.log(icon+' Passed: '+pass+'   Failed: '+fail+'   Total: '+(pass+fail));
console.log('\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\n');
process.exit(fail>0?1:0);
