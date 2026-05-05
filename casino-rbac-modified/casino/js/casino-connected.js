// ===== Casino Frontend — Connected to Backend API =====

// ── Init on load ──────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  updateNavAuth();
  buildHome();
  buildCasino();
  buildLive();
  buildSports();
  buildPromos();

  // Load live data if logged in
  if (Auth.isLoggedIn()) {
    try {
      const { user } = await API.me();
      Auth.setUser(user);
      updateNavAuth();
    } catch {
      Auth.logout();
    }
  }
});

// ── Auth UI ───────────────────────────────────────────────────
function updateNavAuth() {
  const user = Auth.getUser();
  const balanceEl = document.getElementById('user-balance');
  const loginBtn  = document.querySelector('.btn-outline');
  const regBtn    = document.querySelector('.btn-primary');

  if (user) {
    if (balanceEl) balanceEl.textContent = '$' + user.balance.toLocaleString('en', { minimumFractionDigits: 2 });
    if (loginBtn)  { loginBtn.textContent = user.username; loginBtn.onclick = () => openModal('account'); }
    if (regBtn)    { regBtn.textContent = 'Deposit'; regBtn.onclick = () => openModal('deposit'); }
  } else {
    if (balanceEl) balanceEl.style.display = 'none';
    if (loginBtn)  { loginBtn.textContent = 'Login'; loginBtn.onclick = () => openModal('login'); }
    if (regBtn)    { regBtn.textContent = 'Register'; regBtn.onclick = () => openModal('register'); }
  }
}

// ── Login ─────────────────────────────────────────────────────
async function handleLogin(e) {
  e.preventDefault();
  const btn   = document.getElementById('login-btn');
  const email = (document.getElementById('login-username') || document.getElementById('login-email') || {value:''}).value;
  const pass  = document.getElementById('login-pass').value;

  showLoading(btn);
  try {
    const { token, user } = await API.login(email, pass);
    Auth.setToken(token);
    Auth.setUser(user);
    closeModal('login');
    updateNavAuth();
    showToast(`Welcome back, ${user.username}!`);

    // Redirect admin roles to admin panel
    if (['owner','super_agent','agent','cashier'].includes(user.role)) {
      setTimeout(() => { window.location.href = '/admin/dashboard.html'; }, 800);
    }
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading(btn);
  }
}

// ── Register ──────────────────────────────────────────────────
async function handleRegister(e) {
  e.preventDefault();
  const btn      = document.getElementById('register-btn');
  const username = document.getElementById('reg-username').value;
  const email    = '';
  const password = document.getElementById('reg-pass').value;
  const currency = document.getElementById('reg-currency').value;

  showLoading(btn);
  try {
    const { token, user } = await API.register({ username, email, password, currency });
    Auth.setToken(token);
    Auth.setUser(user);
    closeModal('register');
    updateNavAuth();
    showToast(`Account created! Welcome, ${user.username} 🎰`);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading(btn);
  }
}

// ── Deposit ───────────────────────────────────────────────────
async function handleDeposit(e) {
  e.preventDefault();
  if (!Auth.isLoggedIn()) { openModal('login'); return; }
  const btn    = document.getElementById('deposit-btn');
  const amount = document.getElementById('deposit-amount').value;
  const method = document.getElementById('deposit-method').value;

  showLoading(btn);
  try {
    const { new_balance, message } = await API.deposit(amount, method);
    const user = Auth.getUser();
    user.balance = new_balance;
    Auth.setUser(user);
    updateNavAuth();
    closeModal('deposit');
    showToast(message);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading(btn);
  }
}

// ── Withdraw ──────────────────────────────────────────────────
async function handleWithdraw(e) {
  e.preventDefault();
  if (!Auth.isLoggedIn()) { openModal('login'); return; }
  const btn    = document.getElementById('withdraw-btn');
  const amount = document.getElementById('withdraw-amount').value;
  const method = document.getElementById('withdraw-method').value;

  showLoading(btn);
  try {
    const { new_balance, message } = await API.withdraw(amount, method);
    const user = Auth.getUser();
    user.balance = new_balance;
    Auth.setUser(user);
    updateNavAuth();
    closeModal('withdraw');
    showToast(message, 'info');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    hideLoading(btn);
  }
}

// ── Claim bonus ───────────────────────────────────────────────
async function claimBonus(id, btn) {
  if (!Auth.isLoggedIn()) { openModal('login'); showToast('Please login to claim bonuses', 'warning'); return; }
  showLoading(btn, 'Claiming...');
  try {
    const { message } = await API.claimBonus(id);
    showToast(message);
    btn.textContent = 'Claimed!';
    btn.disabled = true;
  } catch (err) {
    showToast(err.message, 'error');
    hideLoading(btn);
  }
}

// ── RENDER HELPERS ────────────────────────────────────────────
function makeSlotCard(s) {
  return `<div class="game-card" onclick="launchGame('${s.name}')">
    <div class="game-img" style="background:${s.color||'#1e1e35'}">${s.icon||'🎰'}</div>
    <div class="game-info">
      <div class="game-name">${s.name}</div>
      <div class="game-prov">${s.prov||s.provider}</div>
      <div class="game-rtp">RTP ${s.rtp}%</div>
    </div>
  </div>`;
}
function makeLiveCard(l) {
  return `<div class="live-card" onclick="launchGame('${l.name}')">
    <div class="live-img" style="background:${l.bg||'#0a1a0a'}">
      ${l.icon||'🎲'}
      <span class="live-badge">LIVE</span>
      <span class="live-players">${l.players} playing</span>
    </div>
    <div class="live-info">
      <div class="live-name">${l.name}</div>
      <div class="live-prov">${l.prov||l.provider}</div>
      <div class="live-limits">${l.limits}</div>
    </div>
  </div>`;
}
function makeMatchRow(m) {
  return `<div class="match-row">
    <div>
      <div class="match-league">${m.league}</div>
      <div class="match-names">${m.t1} vs ${m.t2}</div>
      <div class="match-time">${m.time}</div>
    </div>
    <div class="odds-row">
      ${['1','X','2'].map((l,i)=>`<div class="odd-btn" onclick="placeBet('${m.t1} vs ${m.t2}','${l}',${m.odds[i]})"><span class="odd-label">${l}</span><span class="odd-val">${m.odds[i]}</span></div>`).join('')}
    </div>
  </div>`;
}

// ── Launch game ───────────────────────────────────────────────
function launchGame(name) {
  if (!Auth.isLoggedIn()) {
    showToast('Please login to play', 'warning');
    openModal('login');
    return;
  }
  showToast(`Launching ${name}... 🎮`, 'info');
  // In production: open provider iFrame URL here
}

// ── Place bet ─────────────────────────────────────────────────
function placeBet(match, outcome, odd) {
  if (!Auth.isLoggedIn()) {
    showToast('Please login to bet', 'warning');
    openModal('login');
    return;
  }
  showToast(`Bet placed: ${match} — ${outcome} @ ${odd} ✅`);
}

// ── Build pages ───────────────────────────────────────────────
function buildHome() {
  document.getElementById('home-slots').innerHTML = SLOTS.slice(0, 6).map(makeSlotCard).join('');
  document.getElementById('home-live').innerHTML  = LIVE_TABLES.slice(0, 4).map(makeLiveCard).join('');
  const tabs = SPORTS_LIST.map((s,i) => `<div class="sport-tab${i===0?' active':''}" onclick="switchSportTab(this)">${s}</div>`).join('');
  document.getElementById('home-sports').innerHTML = `<div class="sports-tabs">${tabs}</div>` + MATCHES.slice(0,3).map(makeMatchRow).join('');
}
function buildCasino() {
  const cats = ['All','Pragmatic','Amatic','Novomatic','NetEnt','Microgaming','Megaways','Jackpots'];
  document.getElementById('casino-cats').innerHTML = cats.map((c,i)=>`<div class="chip${i===0?' active':''}" onclick="filterSlots('${c}',this)">${c}</div>`).join('');
  document.getElementById('all-slots').innerHTML   = SLOTS.map(makeSlotCard).join('');
}
function buildLive() {
  const cats = ['All','Roulette','Blackjack','Baccarat','Game Shows'];
  document.getElementById('live-cats').innerHTML = cats.map((c,i)=>`<div class="chip${i===0?' active':''}" onclick="filterLive('${c}',this)">${c}</div>`).join('');
  document.getElementById('all-live').innerHTML  = LIVE_TABLES.map(makeLiveCard).join('');
}
function buildSports() {
  const tabs = SPORTS_LIST.map((s,i)=>`<div class="sport-tab${i===0?' active':''}" onclick="switchSportTabFull(this)">${s}</div>`).join('');
  document.getElementById('sports-tabs-full').innerHTML   = tabs;
  document.getElementById('sports-matches-full').innerHTML = MATCHES.map(makeMatchRow).join('');
}
function buildPromos() {
  document.getElementById('promo-list').innerHTML = PROMOS.map((p,i)=>
    `<div class="promo-card">
      <div class="promo-tag">${p.tag}</div>
      <div class="promo-title">${p.title}</div>
      <div class="promo-val">${p.val}</div>
      <button class="btn-primary" style="margin-top:12px;width:100%" id="bonus-btn-${i}" onclick="claimBonus('${i}',this)">Claim Bonus</button>
    </div>`
  ).join('');
}

// ── Filters ───────────────────────────────────────────────────
function filterSlots(cat, el) {
  document.querySelectorAll('#casino-cats .chip').forEach(c=>c.classList.remove('active'));
  el.classList.add('active');
  const f = cat==='All' ? SLOTS : SLOTS.filter(s=>s.cat===cat);
  document.getElementById('all-slots').innerHTML = f.length ? f.map(makeSlotCard).join('') : '<p style="color:var(--text2);padding:20px">No games for this category.</p>';
}
function filterLive(cat, el) {
  document.querySelectorAll('#live-cats .chip').forEach(c=>c.classList.remove('active'));
  el.classList.add('active');
  const f = cat==='All' ? LIVE_TABLES : LIVE_TABLES.filter(l=>l.cat===cat);
  document.getElementById('all-live').innerHTML = f.length ? f.map(makeLiveCard).join('') : '<p style="color:var(--text2);padding:20px">No tables found.</p>';
}

// ── Page nav ──────────────────────────────────────────────────
function showPage(id, el) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nl').forEach(n=>n.classList.remove('active'));
  document.getElementById('page-'+id).classList.add('active');
  if (el) el.classList.add('active');
}
function switchSportTab(el) { el.parentNode.querySelectorAll('.sport-tab').forEach(t=>t.classList.remove('active')); el.classList.add('active'); }
function switchSportTabFull(el) { el.parentNode.querySelectorAll('.sport-tab').forEach(t=>t.classList.remove('active')); el.classList.add('active'); }

// ── Providers bar ─────────────────────────────────────────────
document.querySelectorAll && document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.prov').forEach(p => {
    p.addEventListener('click', function() {
      document.querySelectorAll('.prov').forEach(x=>x.classList.remove('active'));
      this.classList.add('active');
    });
  });
});

// ── Modals ────────────────────────────────────────────────────
function openModal(id)  { const m = document.getElementById('modal-'+id); if(m) m.classList.add('open'); }
function closeModal(id) { const m = document.getElementById('modal-'+id); if(m) m.classList.remove('open'); }
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.modal-overlay').forEach(o => {
    o.addEventListener('click', e => { if(e.target===o) o.classList.remove('open'); });
  });
  // Attach form handlers
  const loginForm = document.getElementById('login-form');
  const regForm   = document.getElementById('register-form');
  const depForm   = document.getElementById('deposit-form');
  const wdForm    = document.getElementById('withdraw-form');
  if(loginForm) loginForm.addEventListener('submit', handleLogin);
  if(regForm)   regForm.addEventListener('submit', handleRegister);
  if(depForm)   depForm.addEventListener('submit', handleDeposit);
  if(wdForm)    wdForm.addEventListener('submit', handleWithdraw);
});
