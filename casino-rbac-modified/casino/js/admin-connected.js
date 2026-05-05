// ===== Admin Panel — Connected to Backend API =====

let currentRole = 'owner';

// ── Init ──────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  // Check auth
  const user = Auth.getUser();
  if (!user) { window.location.href = '/'; return; }
  if (user.role === 'user') { window.location.href = '/'; return; }

  applyRole(user.role);
  await loadDashboard();
});

// ── Load dashboard data from API ──────────────────────────────
async function loadDashboard() {
  try {
    const { stats, recent_transactions, revenue_by_provider } = await API.dashboard();
    renderDashboard(stats, recent_transactions, revenue_by_provider);
  } catch {
    // Fallback to static data if backend offline
    renderDashboard(null, TRANSACTIONS, null);
  }
}

function renderDashboard(stats, txns, byProvider) {
  // Stats cards
  if (stats) {
    const g = document.getElementById('stats-grid');
    if (g && currentRole === 'owner') {
      g.innerHTML = `
        <div class="stat-card"><div class="stat-label">Total Revenue</div><div class="stat-val">$${(stats.total_revenue||0).toLocaleString()}</div><div class="stat-change up">+12.4% this month</div></div>
        <div class="stat-card"><div class="stat-label">Active Players</div><div class="stat-val">${stats.active_players||0}</div><div class="stat-change up">+5.2% this week</div></div>
        <div class="stat-card"><div class="stat-label">Pending Withdrawals</div><div class="stat-val">${stats.pending_count||0}</div><div class="stat-change down">requests</div></div>
        <div class="stat-card"><div class="stat-label">GGR Today</div><div class="stat-val">$${(stats.ggr_today||0).toLocaleString()}</div><div class="stat-change up">+8.1% vs yesterday</div></div>
      `;
    }
  }

  // Chart
  const providers  = byProvider || [
    { name: 'Pragmatic', ggr: 98200 }, { name: 'Evolution', ggr: 74300 },
    { name: 'Amatic', ggr: 41600 },    { name: 'Sportsbook', ggr: 34440 },
  ];
  const maxGGR = Math.max(...providers.map(p => p.ggr));
  const colors = ['#534AB7','#1D9E75','#BA7517','#378ADD'];
  const chartEl   = document.getElementById('rev-chart');
  const labelsEl  = document.getElementById('rev-labels');
  if (chartEl) {
    chartEl.innerHTML  = providers.map((p,i) =>
      `<div class="chart-bar" style="background:${colors[i]};height:${Math.round(p.ggr/maxGGR*100)}px" title="${p.name}: $${p.ggr.toLocaleString()}"></div>`
    ).join('');
    labelsEl.innerHTML = providers.map(p => `<div class="chart-label">${p.name}</div>`).join('');
  }

  // Category bars
  const catEl = document.getElementById('cat-bars');
  if (catEl) {
    const cats = [{ label:'Slots', val:181400, color:'#534AB7' }, { label:'Live Casino', val:74300, color:'#1D9E75' }, { label:'Sportsbook', val:34440, color:'#BA7517' }];
    const tot  = cats.reduce((s,c) => s+c.val, 0);
    catEl.innerHTML = `<div class="mini-bar">${cats.map(c => {
      const pct = Math.round(c.val/tot*100);
      return `<div class="bar-row"><div class="bar-meta"><span class="bar-label-t">${c.label}</span><span class="bar-val-t">$${(c.val/1000).toFixed(0)}k — ${pct}%</span></div><div class="bar-bg"><div class="bar-fill" style="width:${pct}%;background:${c.color}"></div></div></div>`;
    }).join('')}</div>`;
  }

  // Recent txns table
  const tbody = document.getElementById('recent-txns');
  if (tbody && txns) {
    tbody.innerHTML = txns.slice(0,6).map(t => {
      const isPos = t.type === 'deposit';
      const actions = t.status === 'pending'
        ? `<div class="actions"><button class="btn-sm approve" onclick="approveTxn('${t.id}',this)">Approve</button><button class="btn-sm reject" onclick="rejectTxn('${t.id}',this)">Reject</button></div>`
        : `<button class="btn-sm">View</button>`;
      return `<tr>
        <td>${t.player}</td><td>${t.type}</td>
        <td class="${isPos?'amt-pos':'amt-neg'}">${isPos?'+':'-'}$${t.amount}</td>
        <td>${statusBadge(t.status)}</td>
        <td>${new Date(t.created_at).toLocaleTimeString()}</td>
        <td>${actions}</td>
      </tr>`;
    }).join('');
  }
}

// ── Approve / Reject transactions ─────────────────────────────
async function approveTxn(id, btn) {
  showLoading(btn, '...');
  try {
    await API.approveTransaction(id);
    showToast('Transaction approved ✅');
    btn.closest('tr').querySelector('td:nth-child(4)').innerHTML = statusBadge('completed');
    btn.closest('.actions').innerHTML = '<button class="btn-sm">View</button>';
  } catch(err) { showToast(err.message, 'error'); hideLoading(btn); }
}
async function rejectTxn(id, btn) {
  showLoading(btn, '...');
  try {
    await API.rejectTransaction(id);
    showToast('Transaction rejected', 'warning');
    btn.closest('tr').querySelector('td:nth-child(4)').innerHTML = statusBadge('rejected');
    btn.closest('.actions').innerHTML = '<button class="btn-sm">View</button>';
  } catch(err) { showToast(err.message, 'error'); hideLoading(btn); }
}

// ── Load users ────────────────────────────────────────────────
async function loadUsers() {
  const tbody = document.getElementById('users-tbody');
  tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text2)">Loading...</td></tr>';
  try {
    const { users } = await API.getUsers();
    renderUsers(users);
  } catch { renderUsers(USERS.map(u => ({ ...u, id: u.username }))); }
}
function renderUsers(users) {
  document.getElementById('users-tbody').innerHTML = users.map(u =>
    `<tr>
      <td>${u.username}</td><td>${typeof u.balance==='number'?'$'+u.balance.toLocaleString():u.balance}</td>
      <td>${u.agent||u.agent_id||'—'}</td><td>${statusBadge(u.status)}</td>
      <td>${u.joined||u.created_at?.slice(0,10)||'—'}</td>
      <td><div class="actions">
        <button class="btn-sm">Edit</button>
        <button class="btn-sm reject" onclick="toggleSuspend('${u.id}',this)">Suspend</button>
      </div></td>
    </tr>`
  ).join('');
}
async function filterUsers() {
  const q = document.getElementById('user-search').value;
  const s = document.getElementById('user-status-filter').value;
  try {
    const { users } = await API.getUsers({ search: q, status: s });
    renderUsers(users);
  } catch { }
}
async function toggleSuspend(id, btn) {
  showLoading(btn, '...');
  try {
    const { status } = await API.suspendUser(id);
    showToast(`User ${status}`);
    btn.textContent = status === 'suspended' ? 'Unlock' : 'Suspend';
    hideLoading(btn);
  } catch(err) { showToast(err.message,'error'); hideLoading(btn); }
}

// ── Load agents ───────────────────────────────────────────────
async function loadAgents() {
  const tbody = document.getElementById('agents-tbody');
  tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text2)">Loading...</td></tr>';
  try {
    const { agents } = await API.getAgents();
    renderAgents(agents);
  } catch { renderAgents(AGENTS); }
}
function renderAgents(agents) {
  document.getElementById('agents-tbody').innerHTML = agents.map(a =>
    `<tr>
      <td>${a.name}</td><td>${roleBadge(a.role)}</td>
      <td>${a.players}</td><td>${typeof a.revenue==='number'?'$'+a.revenue.toLocaleString():a.revenue}</td>
      <td>${a.commission}${typeof a.commission==='number'?'%':''}</td>
      <td>${statusBadge(a.status)}</td>
      <td><div class="actions"><button class="btn-sm">Edit</button><button class="btn-sm">Credits</button></div></td>
    </tr>`
  ).join('');
}

// ── Load transactions ─────────────────────────────────────────
async function loadTransactions() {
  const tbody = document.getElementById('txns-tbody');
  tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text2)">Loading...</td></tr>';
  try {
    const { transactions } = await API.getTransactions();
    renderTransactions(transactions);
  } catch { renderTransactions(TRANSACTIONS); }
}
function renderTransactions(txns) {
  document.getElementById('txns-tbody').innerHTML = txns.map(t => {
    const isPos = t.type === 'deposit';
    const actions = t.status === 'pending'
      ? `<div class="actions"><button class="btn-sm approve" onclick="approveTxn('${t.id}',this)">Approve</button><button class="btn-sm reject" onclick="rejectTxn('${t.id}',this)">Reject</button></div>`
      : `<button class="btn-sm">View</button>`;
    return `<tr>
      <td>${t.id}</td><td>${t.player}</td><td>${t.type}</td>
      <td class="${isPos?'amt-pos':'amt-neg'}">${isPos?'+':'-'}$${t.amount}</td>
      <td>${t.method}</td><td>${statusBadge(t.status)}</td>
      <td>${new Date(t.created_at).toLocaleString()}</td><td>${actions}</td>
    </tr>`;
  }).join('');
}

// ── Load reports ──────────────────────────────────────────────
async function loadReports() {
  try {
    const { providers } = await API.reportProviders();
    document.getElementById('reports-tbody').innerHTML = providers.map(r =>
      `<tr><td>${r.provider}</td><td>${r.category}</td><td>${r.bets?.toLocaleString()}</td><td>$${r.ggr?.toLocaleString()}</td><td>${r.rtp}%</td><td>${r.active_games||'—'}</td></tr>`
    ).join('');
  } catch {
    document.getElementById('reports-tbody').innerHTML = REPORTS.map(r =>
      `<tr><td>${r.prov}</td><td>${r.cat}</td><td>${r.bets}</td><td>${r.ggr}</td><td>${r.rtp}</td><td>${r.games}</td></tr>`
    ).join('');
  }
}

// ── Load games ────────────────────────────────────────────────
async function loadGames() {
  const provCards = document.getElementById('provider-summary');
  const tbody = document.getElementById('providers-tbody');
  const summary = [
    { label:'Slots', count:'202 games', sub:'Pragmatic, Amatic, Novomatic', color:'#534AB7' },
    { label:'Live Casino', count:'45 tables', sub:'Evolution, Pragmatic Live', color:'#1D9E75' },
    { label:'Sportsbook', count:'30+ sports', sub:'Football, Tennis...', color:'#BA7517' },
  ];
  provCards.innerHTML = summary.map(s =>
    `<div class="prov-summary" style="border-left-color:${s.color}">
      <div style="font-size:11px;font-weight:600;color:${s.color};margin-bottom:4px">${s.label}</div>
      <div style="font-size:20px;font-weight:600;margin-bottom:2px">${s.count}</div>
      <div style="font-size:12px;color:var(--text2)">${s.sub}</div>
    </div>`
  ).join('');

  try {
    const { providers } = await API.getProviders();
    tbody.innerHTML = providers.map(p =>
      `<tr><td>${p.name}</td><td>${p.category}</td><td>${p.games_count}</td><td>${p.api_version||'—'}</td><td>${statusBadge(p.status)}</td><td><button class="btn-sm">Manage</button></td></tr>`
    ).join('');
  } catch {
    tbody.innerHTML = PROVIDERS.map(p =>
      `<tr><td>${p.name}</td><td>${p.cat||p.category}</td><td>${p.games||p.games_count}</td><td>${p.api||p.api_version||'—'}</td><td>${statusBadge(p.status)}</td><td><button class="btn-sm">Manage</button></td></tr>`
    ).join('');
  }
}

// ── Load bonuses ──────────────────────────────────────────────
async function loadBonuses() {
  try {
    const { bonuses } = await API.getBonuses();
    document.getElementById('bonuses-tbody').innerHTML = bonuses.map(b =>
      `<tr><td>${b.name}</td><td>${b.type}</td><td>${b.value}</td><td>${b.wagering}x</td><td>${b.claims?.toLocaleString()}</td><td>${statusBadge(b.status)}</td>
       <td><div class="actions"><button class="btn-sm">Edit</button><button class="btn-sm reject" onclick="pauseBonus('${b.id}',this)">Pause</button></div></td></tr>`
    ).join('');
  } catch {
    document.getElementById('bonuses-tbody').innerHTML = BONUSES.map(b =>
      `<tr><td>${b.name}</td><td>${b.type}</td><td>${b.val||b.value}</td><td>${b.wager||b.wagering}x</td><td>${b.claims?.toLocaleString()}</td><td>${statusBadge(b.status)}</td>
       <td><div class="actions"><button class="btn-sm">Edit</button><button class="btn-sm reject">Pause</button></div></td></tr>`
    ).join('');
  }
}
async function pauseBonus(id, btn) {
  try {
    await API.updateBonus(id, { status: 'pending' });
    showToast('Bonus paused');
    btn.textContent = 'Resume';
  } catch(err) { showToast(err.message,'error'); }
}

// ── Add user ──────────────────────────────────────────────────
async function addUser() {
  const data = {
    username: document.getElementById('nu-username').value,
    email:    document.getElementById('nu-email').value,
    password: document.getElementById('nu-pass').value,
    balance:  document.getElementById('nu-balance').value,
  };
  try {
    await API.createUser(data);
    showToast('Player created successfully ✅');
    closeModal('user');
    loadUsers();
  } catch(err) { showToast(err.message,'error'); }
}

// ── Add agent ─────────────────────────────────────────────────
async function addAgent() {
  const data = {
    name:       document.getElementById('na-name').value,
    email:      document.getElementById('na-email').value,
    password:   document.getElementById('na-pass').value || 'Agent1234!',
    role:       document.getElementById('na-role').value.toLowerCase().replace(' ','_'),
    commission: document.getElementById('na-comm').value,
  };
  try {
    await API.createAgent(data);
    showToast('Agent created successfully ✅');
    closeModal('agent');
    loadAgents();
  } catch(err) { showToast(err.message,'error'); }
}

// ── Save settings ─────────────────────────────────────────────
async function saveSettings() {
  const data = {
    platform_name:            document.getElementById('s-name')?.value,
    currency:                 document.getElementById('s-currency')?.value,
    min_deposit:              document.getElementById('s-min-dep')?.value,
    max_withdrawal_per_day:   document.getElementById('s-max-wd')?.value,
    agent_commission:         document.getElementById('s-commission')?.value,
    kyc_required:             document.getElementById('s-kyc')?.value,
  };
  try {
    await API.saveSettings(data);
    showToast('Settings saved ✅');
  } catch(err) { showToast(err.message,'error'); }
}

// ── Badge helpers ─────────────────────────────────────────────
function statusBadge(s) {
  const map = { active:'b-active', completed:'b-active', pending:'b-pending', kyc_pending:'b-pending', suspended:'b-suspended', rejected:'b-suspended' };
  return `<span class="badge ${map[s]||'b-pending'}">${s}</span>`;
}
function roleBadge(r) {
  const map = { super_agent:'b-super', agent:'b-agent', cashier:'b-cashier' };
  return `<span class="badge ${map[r]||'b-agent'}">${r.replace('_',' ')}</span>`;
}

// ── Nav & role ────────────────────────────────────────────────
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', async function() {
    const page = this.dataset.page;
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
    this.classList.add('active');
    document.querySelectorAll('.apage').forEach(p=>p.classList.remove('active'));
    document.getElementById('apage-'+page).classList.add('active');
    const titles = { dashboard:'Dashboard', users:'Users', agents:'Agents', transactions:'Transactions', reports:'Reports', games:'Games & Providers', bonuses:'Bonuses', settings:'Settings' };
    document.getElementById('page-title').textContent = titles[page]||page;

    // Lazy load page data
    if (page==='users')        await loadUsers();
    else if (page==='agents')  await loadAgents();
    else if (page==='transactions') await loadTransactions();
    else if (page==='reports') await loadReports();
    else if (page==='games')   await loadGames();
    else if (page==='bonuses') await loadBonuses();
  });
});

document.querySelectorAll('.rsw').forEach(btn => {
  btn.addEventListener('click', function() {
    document.querySelectorAll('.rsw').forEach(b=>b.classList.remove('active'));
    this.classList.add('active');
    applyRole(this.dataset.role);
  });
});

function applyRole(role) {
  currentRole = role;
  const R = ROLE_CONFIG[role];
  if (!R) return;
  document.getElementById('role-pill').textContent    = R.label;
  document.getElementById('role-pill').style.background = R.pill;
  document.getElementById('role-pill').style.color      = R.pillText;
  document.getElementById('tb-role-label').textContent  = 'Logged in as: ' + R.label;
  document.getElementById('tb-avatar').textContent      = R.abbr;

  document.querySelectorAll('.nav-item').forEach(item => {
    item.style.display = R.pages.includes(item.dataset.page) ? 'flex' : 'none';
  });

  // Redirect if active page not allowed
  const active = document.querySelector('.nav-item.active');
  if (active && !R.pages.includes(active.dataset.page)) {
    document.querySelector('.nav-item[data-page="dashboard"]').click();
  }
}

// ── Modals ────────────────────────────────────────────────────
function openModal(id)     { const m = document.getElementById('modal-'+id); if(m) m.classList.add('open'); }
function closeModal(id)    { const m = document.getElementById('modal-'+id); if(m) m.classList.remove('open'); }
function openUserModal()   { openModal('user'); }
function openAgentModal()  { openModal('agent'); }
document.querySelectorAll('.modal-overlay').forEach(o => {
  o.addEventListener('click', e => { if(e.target===o) o.classList.remove('open'); });
});
