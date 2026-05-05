// ===== ADMIN PANEL JS =====

let currentRole = 'owner';

// --- BADGE HELPER ---
function statusBadge(s) {
  const map = { Active: 'b-active', Pending: 'b-pending', Suspended: 'b-suspended', 'KYC Pending': 'b-pending', Completed: 'b-active', Rejected: 'b-suspended' };
  return `<span class="badge ${map[s] || 'b-pending'}">${s}</span>`;
}
function roleBadge(r) {
  const map = { 'Super Agent': 'b-super', Agent: 'b-agent', Cashier: 'b-cashier' };
  return `<span class="badge ${map[r] || 'b-agent'}">${r}</span>`;
}

// --- DASHBOARD ---
function buildDashboard() {
  const providers = ['Pragmatic', 'Evolution', 'Amatic', 'Sportsbook'];
  const revenues = [98200, 74300, 41600, 34440];
  const colors = ['#534AB7', '#1D9E75', '#BA7517', '#378ADD'];
  const maxR = Math.max(...revenues);

  const bars = providers.map((p, i) =>
    `<div class="chart-bar" style="background:${colors[i]};height:${Math.round(revenues[i] / maxR * 100)}px" title="${p}: $${revenues[i].toLocaleString()}"></div>`
  ).join('');
  const labels = providers.map(p => `<div class="chart-label">${p}</div>`).join('');
  document.getElementById('rev-chart').innerHTML = bars;
  document.getElementById('rev-labels').innerHTML = labels;

  const cats = [
    { label: 'Slots', val: 181400, color: '#534AB7' },
    { label: 'Live Casino', val: 74300, color: '#1D9E75' },
    { label: 'Sportsbook', val: 34440, color: '#BA7517' },
  ];
  const total = cats.reduce((a, c) => a + c.val, 0);
  document.getElementById('cat-bars').innerHTML = `<div class="mini-bar">${cats.map(c => {
    const pct = Math.round(c.val / total * 100);
    return `<div class="bar-row">
      <div class="bar-meta"><span class="bar-label-t">${c.label}</span><span class="bar-val-t">$${(c.val / 1000).toFixed(0)}k — ${pct}%</span></div>
      <div class="bar-bg"><div class="bar-fill" style="width:${pct}%;background:${c.color}"></div></div>
    </div>`;
  }).join('')}</div>`;

  document.getElementById('recent-txns').innerHTML = TRANSACTIONS.slice(0, 5).map(t => {
    const isPos = t.amount.startsWith('+');
    const actions = t.status === 'Pending'
      ? `<div class="actions"><button class="btn-sm approve">Approve</button><button class="btn-sm reject">Reject</button></div>`
      : `<button class="btn-sm">View</button>`;
    return `<tr>
      <td>${t.player}</td>
      <td>${t.type}</td>
      <td class="${isPos ? 'amt-pos' : 'amt-neg'}">${t.amount}</td>
      <td>${statusBadge(t.status)}</td>
      <td>${t.date}</td>
      <td>${actions}</td>
    </tr>`;
  }).join('');
}

// --- USERS ---
let usersData = [...USERS];

function buildUsers(data) {
  document.getElementById('users-tbody').innerHTML = (data || usersData).map(u =>
    `<tr>
      <td>${u.username}</td>
      
      <td>${u.balance}</td>
      <td>${u.agent}</td>
      <td>${statusBadge(u.status)}</td>
      <td>${u.joined}</td>
      <td><div class="actions"><button class="btn-sm">Edit</button><button class="btn-sm reject">Ban</button></div></td>
    </tr>`
  ).join('');
}

function filterUsers() {
  const q = document.getElementById('user-search').value.toLowerCase();
  const s = document.getElementById('user-status-filter').value;
  const filtered = usersData.filter(u =>
    u.username.toLowerCase().includes(q) &&
    (s === '' || u.status === s)
  );
  buildUsers(filtered);
}

function openUserModal() { openModal('user'); }

function addUser() {
  const u = {
    username: document.getElementById('nu-username').value || 'new_user',
    email: document.getElementById('nu-email').value || 'user@mail.com',
    balance: '$' + (document.getElementById('nu-balance').value || 0),
    agent: document.getElementById('nu-agent').value,
    status: document.getElementById('nu-status').value,
    joined: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
  };
  usersData.unshift(u);
  buildUsers();
  closeModal('user');
}

// --- AGENTS ---
let agentsData = [...AGENTS];

function buildAgents(data) {
  document.getElementById('agents-tbody').innerHTML = (data || agentsData).map(a =>
    `<tr>
      <td>${a.name}</td>
      <td>${roleBadge(a.role)}</td>
      <td>${a.players}</td>
      <td>${a.revenue}</td>
      <td>${a.comm}</td>
      <td>${statusBadge(a.status)}</td>
      <td><div class="actions"><button class="btn-sm">Edit</button><button class="btn-sm">Credits</button></div></td>
    </tr>`
  ).join('');
}

function openAgentModal() { openModal('agent'); }

function addAgent() {
  const a = {
    name: document.getElementById('na-name').value || 'New Agent',
    role: document.getElementById('na-role').value,
    players: 0,
    revenue: '$0',
    comm: document.getElementById('na-comm').value + '%',
    status: 'Pending',
  };
  agentsData.unshift(a);
  buildAgents();
  closeModal('agent');
}

// --- TRANSACTIONS ---
function buildTransactions() {
  document.getElementById('txns-tbody').innerHTML = TRANSACTIONS.map(t => {
    const isPos = t.amount.startsWith('+');
    const actions = t.status === 'Pending'
      ? `<div class="actions"><button class="btn-sm approve">Approve</button><button class="btn-sm reject">Reject</button></div>`
      : `<button class="btn-sm">View</button>`;
    return `<tr>
      <td>${t.id}</td>
      <td>${t.player}</td>
      <td>${t.type}</td>
      <td class="${isPos ? 'amt-pos' : 'amt-neg'}">${t.amount}</td>
      <td>${t.method}</td>
      <td>${statusBadge(t.status)}</td>
      <td>${t.date}</td>
      <td>${actions}</td>
    </tr>`;
  }).join('');
}

// --- REPORTS ---
function buildReports() {
  document.getElementById('reports-tbody').innerHTML = REPORTS.map(r =>
    `<tr><td>${r.prov}</td><td>${r.cat}</td><td>${r.bets}</td><td>${r.ggr}</td><td>${r.rtp}</td><td>${r.games}</td></tr>`
  ).join('');
}

// --- GAMES ---
function buildGames() {
  const provColors = ['#534AB7', '#1D9E75', '#BA7517'];
  const summary = [
    { label: 'Slots', count: '202 games', sub: 'Pragmatic, Amatic, Novomatic', color: '#534AB7' },
    { label: 'Live Casino', count: '45 tables', sub: 'Evolution, Pragmatic Live', color: '#1D9E75' },
    { label: 'Sportsbook', count: '30+ sports', sub: 'Football, Tennis, Basketball...', color: '#BA7517' },
  ];
  document.getElementById('provider-summary').innerHTML = summary.map(s =>
    `<div class="prov-summary" style="border-left-color:${s.color}">
      <div style="font-size:11px;font-weight:600;color:${s.color};margin-bottom:4px">${s.label}</div>
      <div style="font-size:20px;font-weight:600;margin-bottom:2px">${s.count}</div>
      <div style="font-size:12px;color:var(--text2)">${s.sub}</div>
    </div>`
  ).join('');

  document.getElementById('providers-tbody').innerHTML = PROVIDERS.map(p =>
    `<tr>
      <td>${p.name}</td><td>${p.cat}</td><td>${p.games}</td><td>${p.api}</td>
      <td>${statusBadge(p.status)}</td>
      <td><button class="btn-sm">Manage</button></td>
    </tr>`
  ).join('');
}

// --- BONUSES ---
function buildBonuses() {
  document.getElementById('bonuses-tbody').innerHTML = BONUSES.map(b =>
    `<tr>
      <td>${b.name}</td><td>${b.type}</td><td>${b.val}</td>
      <td>${b.wager}</td><td>${b.claims.toLocaleString()}</td>
      <td>${statusBadge(b.status)}</td>
      <td><div class="actions"><button class="btn-sm">Edit</button><button class="btn-sm reject">Pause</button></div></td>
    </tr>`
  ).join('');
}

// --- NAVIGATION ---
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', function () {
    const page = this.dataset.page;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    this.classList.add('active');
    document.querySelectorAll('.apage').forEach(p => p.classList.remove('active'));
    document.getElementById('apage-' + page).classList.add('active');
    const titles = { dashboard: 'Dashboard', users: 'Users', agents: 'Agents', transactions: 'Transactions', reports: 'Reports', games: 'Games & Providers', bonuses: 'Bonuses', settings: 'Settings' };
    document.getElementById('page-title').textContent = titles[page] || page;
  });
});

// --- ROLE SWITCHER ---
document.querySelectorAll('.rsw').forEach(btn => {
  btn.addEventListener('click', function () {
    currentRole = this.dataset.role;
    document.querySelectorAll('.rsw').forEach(b => b.classList.remove('active'));
    this.classList.add('active');
    applyRole(currentRole);
  });
});

function applyRole(role) {
  const R = ROLE_CONFIG[role];
  document.getElementById('role-pill').textContent = R.label;
  document.getElementById('role-pill').style.background = R.pill;
  document.getElementById('role-pill').style.color = R.pillText;
  document.getElementById('tb-role-label').textContent = 'Logged in as: ' + R.label;
  document.getElementById('tb-avatar').textContent = R.abbr;

  document.querySelectorAll('.nav-item').forEach(item => {
    const page = item.dataset.page;
    const allowed = R.pages;
    item.style.display = allowed.includes(page) ? 'flex' : 'none';
  });

  // If current page not allowed, redirect to dashboard
  const activeItem = document.querySelector('.nav-item.active');
  if (activeItem && !R.pages.includes(activeItem.dataset.page)) {
    document.querySelector('.nav-item[data-page="dashboard"]').click();
  }
}

// --- MODALS ---
function openModal(id) {
  document.getElementById('modal-' + id).classList.add('open');
}
function closeModal(id) {
  document.getElementById('modal-' + id).classList.remove('open');
}
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', function (e) {
    if (e.target === this) this.classList.remove('open');
  });
});

// --- INIT ---
buildDashboard();
buildUsers();
buildAgents();
buildTransactions();
buildReports();
buildGames();
buildBonuses();
applyRole('owner');
