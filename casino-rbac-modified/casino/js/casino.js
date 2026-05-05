// ===== CASINO FRONTEND JS =====

// --- RENDER HELPERS ---
function makeSlotCard(s) {
  return `<div class="game-card">
    <div class="game-img" style="background:${s.color}">${s.icon}</div>
    <div class="game-info">
      <div class="game-name">${s.name}</div>
      <div class="game-prov">${s.prov}</div>
      <div class="game-rtp">RTP ${s.rtp}</div>
    </div>
  </div>`;
}

function makeLiveCard(l) {
  return `<div class="live-card">
    <div class="live-img" style="background:${l.bg}">
      ${l.icon}
      <span class="live-badge">LIVE</span>
      <span class="live-players">${l.players} playing</span>
    </div>
    <div class="live-info">
      <div class="live-name">${l.name}</div>
      <div class="live-prov">${l.prov}</div>
      <div class="live-limits">${l.limits}</div>
    </div>
  </div>`;
}

function makeMatchRow(m) {
  const labs = ['1', 'X', '2'];
  const odds = labs.map((l, i) => `<div class="odd-btn"><span class="odd-label">${l}</span><span class="odd-val">${m.odds[i]}</span></div>`).join('');
  return `<div class="match-row">
    <div>
      <div class="match-league">${m.league}</div>
      <div class="match-names">${m.t1} vs ${m.t2}</div>
      <div class="match-time">${m.time}</div>
    </div>
    <div class="odds-row">${odds}</div>
  </div>`;
}

// --- HOME PAGE ---
function buildHome() {
  document.getElementById('home-slots').innerHTML = SLOTS.slice(0, 6).map(makeSlotCard).join('');
  document.getElementById('home-live').innerHTML = LIVE_TABLES.slice(0, 4).map(makeLiveCard).join('');

  const sportsTabs = SPORTS_LIST.map((s, i) =>
    `<div class="sport-tab${i === 0 ? ' active' : ''}" onclick="switchSportTab(this)">${s}</div>`
  ).join('');
  document.getElementById('home-sports').innerHTML =
    `<div class="sports-tabs">${sportsTabs}</div>` +
    MATCHES.slice(0, 3).map(makeMatchRow).join('');
}

// --- CASINO PAGE ---
function buildCasino() {
  const cats = ['All', 'Pragmatic', 'Amatic', 'Novomatic', 'NetEnt', 'Microgaming', 'Megaways', 'Jackpots'];
  document.getElementById('casino-cats').innerHTML = cats.map((c, i) =>
    `<div class="chip${i === 0 ? ' active' : ''}" onclick="filterSlots('${c}',this)">${c}</div>`
  ).join('');
  document.getElementById('all-slots').innerHTML = SLOTS.map(makeSlotCard).join('');
}

function filterSlots(cat, el) {
  document.querySelectorAll('#casino-cats .chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  const filtered = cat === 'All' ? SLOTS : SLOTS.filter(s => s.cat === cat);
  document.getElementById('all-slots').innerHTML = filtered.length
    ? filtered.map(makeSlotCard).join('')
    : '<p style="color:var(--text2);padding:20px">No games found for this category.</p>';
}

// --- LIVE PAGE ---
function buildLive() {
  const cats = ['All', 'Roulette', 'Blackjack', 'Baccarat', 'Game Shows'];
  document.getElementById('live-cats').innerHTML = cats.map((c, i) =>
    `<div class="chip${i === 0 ? ' active' : ''}" onclick="filterLive('${c}',this)">${c}</div>`
  ).join('');
  document.getElementById('all-live').innerHTML = LIVE_TABLES.map(makeLiveCard).join('');
}

function filterLive(cat, el) {
  document.querySelectorAll('#live-cats .chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
  const filtered = cat === 'All' ? LIVE_TABLES : LIVE_TABLES.filter(l => l.cat === cat);
  document.getElementById('all-live').innerHTML = filtered.length
    ? filtered.map(makeLiveCard).join('')
    : '<p style="color:var(--text2);padding:20px">No tables found.</p>';
}

// --- SPORTS PAGE ---
function buildSports() {
  const tabs = SPORTS_LIST.map((s, i) =>
    `<div class="sport-tab${i === 0 ? ' active' : ''}" onclick="switchSportTabFull(this)">${s}</div>`
  ).join('');
  document.getElementById('sports-tabs-full').innerHTML = tabs;
  document.getElementById('sports-matches-full').innerHTML = MATCHES.map(makeMatchRow).join('');
}

function switchSportTab(el) {
  el.parentNode.querySelectorAll('.sport-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
}
function switchSportTabFull(el) {
  el.parentNode.querySelectorAll('.sport-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
}

// --- PROMOS PAGE ---
function buildPromos() {
  document.getElementById('promo-list').innerHTML = PROMOS.map(p =>
    `<div class="promo-card">
      <div class="promo-tag">${p.tag}</div>
      <div class="promo-title">${p.title}</div>
      <div class="promo-val">${p.val}</div>
      <button class="btn-primary" style="margin-top:12px;width:100%">Claim Bonus</button>
    </div>`
  ).join('');
}

// --- PAGE NAVIGATION ---
function showPage(id, el) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nl').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  if (el) el.classList.add('active');
}

// --- PROVIDERS BAR ---
document.querySelectorAll('.prov').forEach(p => {
  p.addEventListener('click', function () {
    document.querySelectorAll('.prov').forEach(x => x.classList.remove('active'));
    this.classList.add('active');
  });
});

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
buildHome();
buildCasino();
buildLive();
buildSports();
buildPromos();
