// ===== Casino Frontend JS — Real Games from API =====
// Fetches real games from /api/games/catalog (games.json — 13,669 games)
// Real thumbnails from the provider CDN.
// All other logic (auth, launch, websocket) unchanged.
'use strict';

const CATALOG_URL = '/api/games/catalog';

// ── Top providers to show (vendor keys from games.json) ──────
const FEATURED_PROVIDERS = [
  { id: 'pragmatic',    name: 'Pragmatic Play'  },
  { id: 'kagaming',     name: 'KAGaming'        },
  { id: 'hacksaw',      name: 'Hacksaw'         },
  { id: 'habanero',     name: 'Habanero'        },
  { id: 'bgaming',      name: 'BGaming'         },
  { id: 'spinomenal',   name: 'Spinomenal'      },
  { id: 'yggdrasil-a',  name: 'Yggdrasil'       },
  { id: 'micro-gaming', name: 'Microgaming'     },
  { id: 'redtigerWC',   name: 'Red Tiger'       },
  { id: 'evoplay',      name: 'Evoplay'         },
  { id: 'netentWC',     name: 'NetEnt'          },
  { id: 'wazdan-a',     name: 'Wazdan'          },
];

// VOL colors
const VCOL = {
  '1':'#1D9E75','1.5':'#1D9E75',
  '2':'#BA7517','2.5':'#BA7517',
  '3':'#E24B4A','3.5':'#E24B4A',
  '4':'#A32D2D','5':'#791F1F',
};

// ─────────────────────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  updateNav();

  // Auth check
  if (Auth.isLoggedIn()) {
    try {
      const { user } = await API.me();
      Auth.setUser(user);
      if (['owner','super_agent','agent','cashier'].includes(user.role)) {
        window.location.href = '/admin/dashboard.html';
        return;
      }
      updateNav();
      connectWebSocket();
    } catch { Auth.logout(); }
  }

  // Build all sections with real data
  await Promise.all([
    buildHome(),
    buildCasino(),
  ]);
  buildLive();
  buildSports();
  buildPromos();

  // Form listeners
  document.getElementById('login-form')?.addEventListener('submit', handleLogin);
  document.getElementById('register-form')?.addEventListener('submit', handleRegister);
  document.querySelectorAll('.modal-overlay').forEach(o => {
    o.addEventListener('click', e => { if (e.target === o) o.classList.remove('open'); });
  });
});

// ─────────────────────────────────────────────────────────────
// FETCH GAMES FROM REAL API
// ─────────────────────────────────────────────────────────────
async function fetchGames(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${CATALOG_URL}?${qs}`);
  if (!res.ok) throw new Error('Failed to fetch games');
  return res.json();
}

// ─────────────────────────────────────────────────────────────
// RENDER — Real game card with actual thumbnail
// ─────────────────────────────────────────────────────────────
function makeGameCard(g) {
  const img      = g.image || '';
  const volColor = VCOL[String(g.volatility)] || '#666';
  const rtp      = g.rtp != null ? `${g.rtp}%` : '';

  return `
  <div class="game-card" onclick="openGameModal('${g.id}','${escAttr(g.name)}','${escAttr(g.provider)}','${escAttr(img)}',${!!g.fun_mode})">
    <div class="game-thumb-wrap" style="position:relative;height:120px;overflow:hidden;background:#0f0f1a">
      ${img
        ? `<img src="${img}" alt="${escAttr(g.name)}" loading="lazy"
                style="width:100%;height:100%;object-fit:cover;display:block"
                onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
        : ''}
      <div style="${img ? 'display:none' : ''}width:100%;height:100%;align-items:center;justify-content:center;font-size:32px;font-weight:700;color:var(--purple);background:linear-gradient(135deg,#1e1e35,#0f0f1a)">
        ${g.name.charAt(0)}
      </div>
      ${g.fun_mode ? '<span style="position:absolute;top:5px;right:5px;background:rgba(29,158,117,.25);color:#1D9E75;border:1px solid rgba(29,158,117,.4);padding:2px 6px;border-radius:99px;font-size:9px;font-weight:700">DEMO</span>' : ''}
      <div class="game-hover-overlay" style="position:absolute;inset:0;background:rgba(0,0,0,.55);opacity:0;transition:opacity .15s;display:flex;align-items:center;justify-content:center;gap:6px;flex-direction:column">
        <button style="padding:6px 18px;border-radius:6px;background:var(--purple);color:#fff;border:none;font-size:11px;font-weight:600;cursor:pointer"
                onclick="event.stopPropagation();launchGame('${g.id}','${escAttr(g.name)}')">
          Play
        </button>
        ${g.fun_mode ? `<button style="padding:4px 14px;border-radius:6px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);color:#ccc;font-size:10px;cursor:pointer"
                onclick="event.stopPropagation();launchDemo('${g.id}','${escAttr(g.name)}')">
          Demo
        </button>` : ''}
      </div>
    </div>
    <div class="game-info">
      <div class="game-name" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${escAttr(g.name)}">${g.name}</div>
      <div class="game-prov" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${g.provider}</div>
      ${rtp ? `<div class="game-rtp" style="display:flex;justify-content:space-between">
        <span>RTP ${rtp}</span>
        ${g.volatility ? `<span style="color:${volColor};font-size:10px">${getVolLabel(g.volatility)}</span>` : ''}
      </div>` : ''}
    </div>
  </div>`;
}

// Card hover effect
document.addEventListener('mouseover', e => {
  const card = e.target.closest('.game-card');
  if (card) {
    const overlay = card.querySelector('.game-hover-overlay');
    if (overlay) overlay.style.opacity = '1';
  }
});
document.addEventListener('mouseout', e => {
  const card = e.target.closest('.game-card');
  if (card) {
    const overlay = card.querySelector('.game-hover-overlay');
    if (overlay) overlay.style.opacity = '0';
  }
});

function getVolLabel(v) {
  const m = {'1':'Low','1.5':'Low-Med','2':'Medium','2.5':'Med-High','3':'High','3.5':'High','4':'Very High','5':'Extreme'};
  return m[String(v)] || '';
}

// Skeleton loader
function renderSkeletons(container, count = 8) {
  container.innerHTML = Array.from({length: count}).map(() => `
    <div class="game-card" style="pointer-events:none">
      <div style="height:120px;background:linear-gradient(90deg,#1e1e35 25%,#252545 50%,#1e1e35 75%);background-size:200% 100%;animation:shimmer 1.4s infinite"></div>
      <div class="game-info">
        <div style="height:10px;border-radius:4px;background:#1e1e35;margin-bottom:6px;animation:shimmer 1.4s infinite"></div>
        <div style="height:9px;border-radius:4px;background:#1a1a30;width:65%;animation:shimmer 1.4s infinite"></div>
      </div>
    </div>`).join('');

  // Add shimmer keyframe if not there
  if (!document.getElementById('shimmer-style')) {
    const s = document.createElement('style');
    s.id = 'shimmer-style';
    s.textContent = '@keyframes shimmer{to{background-position:-200% 0}}';
    document.head.appendChild(s);
  }
}

// ─────────────────────────────────────────────────────────────
// BUILD HOME — hot slots + provider bar
// ─────────────────────────────────────────────────────────────
async function buildHome() {
  const homeSlots = document.getElementById('home-slots');
  const homeLive  = document.getElementById('home-live');
  const provBar   = document.getElementById('home-providers');

  if (homeSlots) renderSkeletons(homeSlots, 6);

  try {
    // Fetch 12 featured slots
    const data = await fetchGames({ type: 'slots', limit: 12, page: 1 });
    if (homeSlots) {
      homeSlots.innerHTML = (data.games || []).slice(0,6).map(makeGameCard).join('');
    }
  } catch(err) {
    if (homeSlots) homeSlots.innerHTML = '<p style="color:var(--text3);padding:20px;font-size:13px">Could not load games — is the server running?</p>';
  }

  // Provider pills
  if (provBar) buildProviderPills(provBar);
}

// Provider pill bar on home page
function buildProviderPills(container) {
  const allPill = `<div class="prov active" onclick="filterByProvider('',this)">All</div>`;
  const pills   = FEATURED_PROVIDERS.map(p =>
    `<div class="prov" onclick="filterByProvider('${p.id}',this)">${p.name}</div>`
  ).join('');
  container.innerHTML = allPill + pills;
}

// ─────────────────────────────────────────────────────────────
// BUILD CASINO PAGE — provider chips + all slots
// ─────────────────────────────────────────────────────────────
let currentProvider = '';
let currentType     = 'slots';
let currentPage     = 1;
let searchTimer     = null;

async function buildCasino() {
  // Provider chips
  const catEl = document.getElementById('casino-cats');
  if (catEl) {
    const allChip = `<div class="chip active" onclick="filterSlots('all-types',this)">All</div>`;
    const typeChips = ['slots','roulette','blackjack','baccarat','crashgame','instantgame','dice','plinko']
      .map(t => `<div class="chip" onclick="filterSlots('${t}',this)">${capitalise(t)}</div>`).join('');
    catEl.innerHTML = allChip + typeChips;
  }

  // Provider selector (below chips)
  const provSel = document.getElementById('casino-provider-select');
  if (provSel) {
    provSel.innerHTML = `<option value="">All Providers</option>` +
      FEATURED_PROVIDERS.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
    provSel.addEventListener('change', () => {
      currentProvider = provSel.value;
      currentPage = 1;
      loadCasinoGames();
    });
  }

  await loadCasinoGames();
}

async function loadCasinoGames() {
  const container = document.getElementById('all-slots');
  const paginEl   = document.getElementById('casino-pagination');
  if (!container) return;

  renderSkeletons(container, 20);

  const params = { limit: 40, page: currentPage };
  if (currentProvider) params.vendor = currentProvider;
  if (currentType && currentType !== 'all-types') params.type = currentType;

  const searchEl = document.getElementById('casino-search');
  if (searchEl?.value) params.search = searchEl.value;

  try {
    const data = await fetchGames(params);
    const games = data.games || [];

    if (!games.length) {
      container.innerHTML = '<p style="color:var(--text3);padding:30px;text-align:center;grid-column:1/-1;font-size:13px">No games found.</p>';
    } else {
      container.innerHTML = games.map(makeGameCard).join('');
    }

    // Pagination
    if (paginEl && data.pages > 1) {
      paginEl.innerHTML = `
        <button class="btn-outline" onclick="changeCasinoPage(${currentPage - 1})" ${currentPage<=1?'disabled':''} style="padding:6px 16px">← Prev</button>
        <span style="font-size:12px;color:var(--text3)">Page ${data.page} / ${data.pages} &nbsp;·&nbsp; ${data.total.toLocaleString()} games</span>
        <button class="btn-outline" onclick="changeCasinoPage(${currentPage + 1})" ${currentPage>=data.pages?'disabled':''} style="padding:6px 16px">Next →</button>`;
    } else if (paginEl) {
      paginEl.innerHTML = '';
    }
  } catch(err) {
    container.innerHTML = `<p style="color:var(--danger);padding:20px;font-size:13px">${err.message}</p>`;
  }
}

async function changeCasinoPage(page) {
  currentPage = Math.max(1, page);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  await loadCasinoGames();
}

// ─────────────────────────────────────────────────────────────
// FILTERS
// ─────────────────────────────────────────────────────────────
async function filterSlots(type, el) {
  document.querySelectorAll('#casino-cats .chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  currentType = type;
  currentPage = 1;
  await loadCasinoGames();
}

async function filterByProvider(vendorId, el) {
  document.querySelectorAll('.prov').forEach(p => p.classList.remove('active'));
  el.classList.add('active');
  currentProvider = vendorId;
  currentPage     = 1;
  // Show casino page
  showPage('casino', document.querySelector('.nl[onclick*="casino"]'));
  await loadCasinoGames();
}

function onSearchInput(val) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    currentPage = 1;
    loadCasinoGames();
  }, 350);
}

// ─────────────────────────────────────────────────────────────
// LIVE GAMES — roulette, blackjack, baccarat from API
// ─────────────────────────────────────────────────────────────
async function buildLive() {
  const container = document.getElementById('all-live');
  const catEl     = document.getElementById('live-cats');
  if (!container) return;

  // Live type chips
  if (catEl) {
    catEl.innerHTML = ['All','Roulette','Blackjack','Baccarat'].map((c,i) =>
      `<div class="chip${i===0?' active':''}" onclick="filterLive('${c.toLowerCase()}',this)">${c}</div>`
    ).join('');
  }

  renderSkeletons(container, 8);
  await loadLiveGames('all');
}

async function loadLiveGames(type) {
  const container = document.getElementById('all-live');
  if (!container) return;
  renderSkeletons(container, 8);

  try {
    let games = [];
    if (type === 'all') {
      // Fetch a mix of live types
      const [rou, blk, bac] = await Promise.all([
        fetchGames({ type:'roulette',  limit:6 }),
        fetchGames({ type:'blackjack', limit:4 }),
        fetchGames({ type:'baccarat',  limit:4 }),
      ]);
      games = [...(rou.games||[]), ...(blk.games||[]), ...(bac.games||[])];
    } else {
      const data = await fetchGames({ type, limit: 20 });
      games = data.games || [];
    }

    if (!games.length) {
      container.innerHTML = '<p style="color:var(--text3);padding:20px;font-size:13px">No live games found.</p>';
    } else {
      // Use live-card style with LIVE badge
      const playerCounts = [342,88,215,43,176,99,310,56,142,78,190,65,233,48,155,82];
      container.innerHTML = games.map((g, i) => {
        const img     = g.image_lg || g.image || '';
        const players = playerCounts[i % playerCounts.length];
        return `
        <div class="live-card" onclick="openGameModal('${g.id}','${escAttr(g.name)}','${escAttr(g.provider)}','${escAttr(img)}',${!!g.fun_mode})">
          <div class="live-img" style="position:relative;height:110px;overflow:hidden;background:#0a1a0a">
            ${img ? `<img src="${img}" alt="${escAttr(g.name)}" loading="lazy" style="width:100%;height:100%;object-fit:cover" onerror="this.style.display='none'">` : ''}
            <span class="live-badge">LIVE</span>
            <span class="live-players">${players} playing</span>
          </div>
          <div class="live-info">
            <div class="live-name" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${g.name}</div>
            <div class="live-prov">${g.provider}</div>
            ${g.rtp ? `<div class="live-limits">RTP ${g.rtp}%</div>` : ''}
          </div>
        </div>`;
      }).join('');
    }
  } catch(err) {
    container.innerHTML = `<p style="color:var(--danger);padding:20px;font-size:13px">${err.message}</p>`;
  }
}

async function filterLive(type, el) {
  document.querySelectorAll('#live-cats .chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  await loadLiveGames(type === 'all' ? 'all' : type);
}

// ─────────────────────────────────────────────────────────────
// GAME MODAL — shows real info before launching
// ─────────────────────────────────────────────────────────────
let _modalGameId = null;
let _modalHasFun = false;

function openGameModal(gameId, name, provider, img, hasFunMode) {
  _modalGameId = gameId;
  _modalHasFun = hasFunMode;

  const user = Auth.getUser();
  const modal = document.getElementById('game-modal');
  if (!modal) {
    // No modal in HTML — just launch directly
    launchGame(gameId, name);
    return;
  }

  // Populate modal
  const imgEl = modal.querySelector('#gm-img');
  if (imgEl) {
    imgEl.src   = img || '';
    imgEl.style.display = img ? '' : 'none';
    imgEl.onerror = () => { imgEl.style.display = 'none'; };
  }

  const titleEl = modal.querySelector('#gm-title');
  if (titleEl) titleEl.textContent = name;

  const provEl = modal.querySelector('#gm-provider');
  if (provEl) provEl.textContent = provider;

  const demoBtn = modal.querySelector('#gm-demo-btn');
  if (demoBtn) demoBtn.style.display = hasFunMode ? '' : 'none';

  const playBtn = modal.querySelector('#gm-play-btn');
  if (playBtn) playBtn.textContent = user ? 'Play for real' : 'Login to play';

  const balRow = modal.querySelector('#gm-balance');
  if (balRow) {
    balRow.style.display = (user && user.role === 'user') ? '' : 'none';
    const balAmt = modal.querySelector('#gm-balance-amt');
    if (balAmt && user) balAmt.textContent = '$' + parseFloat(user.balance||0).toLocaleString('en',{minimumFractionDigits:2});
  }

  modal.classList.add('open');
}

function closeGameModal() {
  const modal = document.getElementById('game-modal');
  if (modal) modal.classList.remove('open');
}

// Called from modal Play button
async function doModalPlay(mode) {
  if (!_modalGameId) return;
  if (mode === 'real') await launchGame(_modalGameId, '');
  else await launchDemo(_modalGameId, '');
  closeGameModal();
}

// ─────────────────────────────────────────────────────────────
// LAUNCH GAME (unchanged logic — calls backend)
// ─────────────────────────────────────────────────────────────
async function launchGame(gameId, name) {
  const user = Auth.getUser();
  if (!user) {
    showToast('Please login to play', 'warning');
    openModal('login');
    return;
  }
  if (user.status === 'kyc_pending') {
    showToast('Account pending verification. Contact your cashier.', 'warning');
    return;
  }
  if (user.status === 'suspended') {
    showToast('Account suspended. Contact support.', 'error');
    return;
  }

  showToast(`Loading ${name || gameId}... 🎰`, 'info');

  try {
    const res = await fetch('/api/launch', {
      method:  'POST',
      headers: { 'Content-Type':'application/json', 'Authorization':`Bearer ${Auth.getToken()}` },
      body:    JSON.stringify({ game_id: gameId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Launch failed');

    const launchUrl = data.launch_url || data.gameUrl || data.url;
    if (!launchUrl) throw new Error(data.error || 'No launch URL returned');
    openGameFrame(launchUrl, name || gameId);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function launchDemo(gameId, name) {
  showToast(`Loading demo... 🎰`, 'info');
  try {
    const res = await fetch('/api/launch/demo', {
      method:  'POST',
      headers: { 'Content-Type':'application/json' },
      body:    JSON.stringify({ game_id: gameId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Demo failed');
    const url = data.launch_url || data.gameUrl || data.url;
    if (!url) throw new Error('No demo URL returned');
    openGameFrame(url, (name || gameId) + ' — Demo');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ── iFrame overlay (unchanged) ────────────────────────────────
function openGameFrame(url, title) {
  document.getElementById('game-frame-overlay')?.remove();
  const overlay = document.createElement('div');
  overlay.id = 'game-frame-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.92);z-index:10000;display:flex;flex-direction:column;align-items:center;justify-content:center;';
  overlay.innerHTML = `
    <div style="width:100%;max-width:1200px;height:90vh;display:flex;flex-direction:column;border-radius:12px;overflow:hidden;box-shadow:0 0 60px rgba(0,0,0,.8)">
      <div style="background:#13131f;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2a2a3d">
        <span style="color:#fff;font-weight:600;font-size:15px">🎰 ${title}</span>
        <button onclick="closeGameFrame()" style="background:#E24B4A;color:#fff;border:none;padding:6px 16px;border-radius:6px;cursor:pointer;font-weight:600">✕ Close</button>
      </div>
      <iframe src="${url}" style="flex:1;border:none;background:#000" allow="autoplay; fullscreen" allowfullscreen></iframe>
    </div>`;
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
}

function closeGameFrame() {
  document.getElementById('game-frame-overlay')?.remove();
  document.body.style.overflow = '';
  API.me().then(({ user }) => { Auth.setUser(user); updateNav(); }).catch(() => {});
}

// ─────────────────────────────────────────────────────────────
// WEBSOCKET (unchanged)
// ─────────────────────────────────────────────────────────────
function connectWebSocket() {
  if (typeof io === 'undefined') return;
  const token = Auth.getToken();
  if (!token) return;
  const sock = io('/', { auth:{ token }, transports:['websocket','polling'] });
  sock.on('balance:update', ({ balance }) => {
    const u = Auth.getUser();
    if (u) { u.balance = balance; Auth.setUser(u); updateNav(); }
  });
}

// ─────────────────────────────────────────────────────────────
// NAV (unchanged)
// ─────────────────────────────────────────────────────────────
function updateNav() {
  const user = Auth.getUser();
  const nav  = document.getElementById('nav-right');
  if (!nav) return;
  if (user && user.role === 'user') {
    nav.innerHTML = `
      <div class="balance" title="Contact cashier to top up">$${parseFloat(user.balance||0).toLocaleString('en',{minimumFractionDigits:2})}</div>
      <a class="btn-outline" href="profile.html">My Account</a>
      <button class="btn-outline" onclick="Auth.logout()">Logout</button>`;
  } else {
    nav.innerHTML = `
      <button class="btn-outline" onclick="openModal('login')">Login</button>
      <button class="btn-primary"  onclick="openModal('register')">Register</button>`;
  }
}

// ─────────────────────────────────────────────────────────────
// AUTH FORMS (unchanged)
// ─────────────────────────────────────────────────────────────
async function handleLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('login-btn');
  showLoading(btn, 'Logging in...');
  try {
    // Support both id="login-username" (new) and legacy id="login-email"
    const unameEl = document.getElementById('login-username') || document.getElementById('login-email');
    const { token, user } = await API.login(
      unameEl.value,
      document.getElementById('login-pass').value
    );
    Auth.setToken(token); Auth.setUser(user);
    if (['owner','super_agent','agent','cashier'].includes(user.role)) {
      window.location.href = '/admin/dashboard.html'; return;
    }
    closeModal('login'); updateNav();
    showToast(`Welcome back, ${user.username}! 🎰`);
    connectWebSocket();
  } catch (err) { showToast(err.message, 'error'); }
  finally { hideLoading(btn); }
}

async function handleRegister(e) {
  e.preventDefault();
  const btn = document.getElementById('register-btn');
  showLoading(btn, 'Creating...');
  try {
    const { token, user } = await API.register({
      username: document.getElementById('reg-username').value,
      password: document.getElementById('reg-pass').value,
    });
    Auth.setToken(token); Auth.setUser(user);
    closeModal('register'); updateNav();
    showToast(`Account created! Welcome, ${user.username} 🎰`);
  } catch (err) { showToast(err.message, 'error'); }
  finally { hideLoading(btn); }
}

// ─────────────────────────────────────────────────────────────
// STATIC SECTIONS (sports, promos — unchanged)
// ─────────────────────────────────────────────────────────────
function buildSports() {
  if (typeof MATCHES === 'undefined' || typeof SPORTS_LIST === 'undefined') return;
  const tabs = SPORTS_LIST.map((s,i) => `<div class="sport-tab${i===0?' active':''}" onclick="switchTab(this)">${s}</div>`).join('');
  const homeEl = document.getElementById('home-sports');
  if (homeEl) homeEl.innerHTML = `<div class="sports-tabs">${tabs}</div>` + MATCHES.slice(0,3).map(makeMatchRow).join('');
  const tabsEl = document.getElementById('sports-tabs-full');
  if (tabsEl) tabsEl.innerHTML = tabs;
  const matchEl = document.getElementById('sports-matches-full');
  if (matchEl) matchEl.innerHTML = MATCHES.map(makeMatchRow).join('');
}

function buildPromos() {
  if (typeof PROMOS === 'undefined') return;
  const promoEl = document.getElementById('promo-list');
  if (promoEl) promoEl.innerHTML = PROMOS.map(p => `
    <div class="promo-card">
      <div class="promo-tag">${p.tag}</div>
      <div class="promo-title">${p.title}</div>
      <div class="promo-val">${p.val}</div>
    </div>`).join('');
}

function makeMatchRow(m) {
  return `<div class="match-row">
    <div>
      <div class="match-league">${m.league}</div>
      <div class="match-names">${m.t1} vs ${m.t2}</div>
      <div class="match-time">${m.time}</div>
    </div>
    <div class="odds-row">
      ${['1','X','2'].map((l,i) => `<div class="odd-btn" onclick="placeBet('${m.t1} vs ${m.t2}','${l}',${m.odds[i]})"><span class="odd-label">${l}</span><span class="odd-val">${m.odds[i]}</span></div>`).join('')}
    </div>
  </div>`;
}

function placeBet(match, outcome, odd) {
  if (!Auth.isLoggedIn()) { showToast('Please login to bet', 'warning'); openModal('login'); return; }
  showToast(`Bet placed: ${match} — ${outcome} @ ${odd} ✅`);
}

// ─────────────────────────────────────────────────────────────
// PAGE NAVIGATION (unchanged)
// ─────────────────────────────────────────────────────────────
function showPage(id, el) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nl').forEach(n => n.classList.remove('active'));
  const pageEl = document.getElementById('page-' + id);
  if (pageEl) pageEl.classList.add('active');
  if (el) el.classList.add('active');
}
function openModal(id)  { document.getElementById('modal-'+id)?.classList.add('open'); }
function closeModal(id) { document.getElementById('modal-'+id)?.classList.remove('open'); }
function switchTab(el)  { el.parentNode.querySelectorAll('.sport-tab').forEach(t=>t.classList.remove('active')); el.classList.add('active'); }

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────
function escAttr(str) { return String(str||'').replace(/'/g,'&#39;').replace(/"/g,'&quot;'); }
function capitalise(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
