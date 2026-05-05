// ===== BetPro — Sportsbook UI Logic =====
// Handles: match panels, betslip, sport filtering, odds selection.
// Works on top of casino-frontend.js (auth, API, modals stay the same).
'use strict';

/* ── Betslip state ────────────────────────────────────────── */
const betslip = [];   // [{ id, match, selection, odd, stake }]

/* ── Data: leagues → matches ─────────────────────────────── */
const LEAGUES = [
  {
    name: 'UEFA Champions League',
    country: 'Europe',
    icon: '🏆',
    sport: 'Football',
    matches: [
      { t1:'Real Madrid',    t2:'PSG',           time:'Today 21:00', odds:['1.85','3.40','4.20'], live:false },
      { t1:'Man City',       t2:'Bayern Munich',  time:'Today 20:45', odds:['2.05','3.30','3.60'], live:false },
    ]
  },
  {
    name: 'Premier League',
    country: 'England',
    icon: '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
    sport: 'Football',
    matches: [
      { t1:'Arsenal',        t2:'Liverpool',      time:'Today 19:45', odds:['2.40','3.30','2.90'], live:false },
      { t1:'Chelsea',        t2:'Man Utd',         time:'Tomorrow 15:00', odds:['2.20','3.40','3.20'], live:false },
      { t1:'Tottenham',      t2:'Newcastle',       time:'Tomorrow 17:30', odds:['2.60','3.10','2.70'], live:false },
    ]
  },
  {
    name: 'La Liga',
    country: 'Spain',
    icon: '🇪🇸',
    sport: 'Football',
    matches: [
      { t1:'Barcelona',      t2:'Atletico Madrid', time:'Tomorrow 20:00', odds:['1.70','3.60','4.80'], live:false },
      { t1:'Real Betis',     t2:'Sevilla',          time:'Sunday 16:00',   odds:['2.50','3.20','2.80'], live:false },
    ]
  },
  {
    name: 'Serie A',
    country: 'Italy',
    icon: '🇮🇹',
    sport: 'Football',
    matches: [
      { t1:'Juventus',       t2:'Inter Milan',     time:'Tomorrow 21:45', odds:['2.40','3.10','2.90'], live:false },
      { t1:'AC Milan',       t2:'Napoli',           time:'Saturday 20:45', odds:['2.10','3.40','3.30'], live:false },
    ]
  },
  {
    name: 'Bundesliga',
    country: 'Germany',
    icon: '🇩🇪',
    sport: 'Football',
    matches: [
      { t1:'Bayern Munich',  t2:'Dortmund',        time:'Saturday 18:30', odds:['1.65','3.90','5.00'], live:false },
      { t1:'Leverkusen',     t2:'Frankfurt',        time:'Saturday 15:30', odds:['1.90','3.50','4.00'], live:false },
    ]
  },
  {
    name: 'NBA',
    country: 'USA',
    icon: '🏀',
    sport: 'Basketball',
    matches: [
      { t1:'LA Lakers',      t2:'Boston Celtics',  time:'Today 02:30',    odds:['1.95','—','1.85'], live:false },
      { t1:'Golden State',   t2:'Miami Heat',      time:'Tomorrow 01:00', odds:['1.75','—','2.10'], live:false },
    ]
  },
  {
    name: 'ATP — Roland Garros',
    country: 'France',
    icon: '🎾',
    sport: 'Tennis',
    matches: [
      { t1:'Djokovic',       t2:'Alcaraz',         time:'Today 14:00',    odds:['1.70','—','2.15'], live:false },
      { t1:'Medvedev',       t2:'Sinner',           time:'Tomorrow 12:00', odds:['2.40','—','1.58'], live:false },
    ]
  },
];

/* ── Render a match row (Bet365 style) ───────────────────── */
function renderMatchRow(m, leagueName) {
  const id = btoa(m.t1 + m.t2 + m.time).slice(0,12);
  const labels = m.odds.length === 3 ? ['1','X','2'] : ['1','2'];
  const isLive = m.live;

  const timeCol = isLive
    ? `<div class="match-time-col">
         <span class="live-badge-row"><span class="live-dot"></span>LIVE</span>
         <span class="live-minute">67'</span>
       </div>`
    : `<div class="match-time-col">
         <span class="match-time-val">${m.time.includes('Today') ? m.time.replace('Today ','') : m.time.replace('Tomorrow ','')}</span>
         <span class="match-date-val">${m.time.includes('Today') ? 'Today' : m.time.includes('Tomorrow') ? 'Tomorrow' : m.time.split(' ')[0]}</span>
       </div>`;

  const oddsHtml = labels.map((lbl, i) => {
    const val = m.odds[i] || '—';
    if (val === '—') {
      return `<div class="odd-btn unavailable" title="Not available">
        <span class="odd-label">${lbl}</span>
        <span class="odd-val">—</span>
      </div>`;
    }
    return `<div class="odd-btn" id="odd-${id}-${i}"
      onclick="toggleOdd(this,'${id}-${i}','${m.t1} vs ${m.t2}','${lbl === '1' ? m.t1 : lbl === '2' ? m.t2 : 'Draw'}','${val}','${leagueName}')">
      <span class="odd-label">${lbl}</span>
      <span class="odd-val">${val}</span>
    </div>`;
  }).join('');

  return `<div class="match-row">
    ${timeCol}
    <div class="match-teams-col">
      <div class="match-teams">
        <div class="match-team">${m.t1}${isLive ? '<span class="match-team-score">1</span>' : ''}</div>
        <div class="match-team">${m.t2}${isLive ? '<span class="match-team-score">0</span>' : ''}</div>
      </div>
      <div class="match-meta">
        <span>${leagueName}</span>
        <span class="match-meta-dot"></span>
        <span>Match Winner</span>
      </div>
    </div>
    <div class="odds-row">${oddsHtml}</div>
    <div class="match-more" title="More markets" onclick="showToast('More markets coming soon','info')">
      <span class="match-more-count">+12</span>
      <span>more</span>
    </div>
  </div>`;
}

/* ── Render a full league panel ─────────────────────────── */
function renderPanel(league) {
  const rows = league.matches.map(m => renderMatchRow(m, league.name)).join('');
  return `<div class="panel">
    <div class="panel-head">
      <div class="panel-head-left">
        <span class="panel-league-icon">${league.icon}</span>
        <div>
          <div class="panel-league-name">${league.name}</div>
          <div class="panel-league-sub">${league.country}</div>
        </div>
      </div>
      <div class="panel-odds-header">
        ${league.matches[0]?.odds.length === 2
          ? '<div class="poh-label">1</div><div class="poh-label">2</div>'
          : '<div class="poh-label">1</div><div class="poh-label">X</div><div class="poh-label">2</div>'}
      </div>
    </div>
    ${rows}
  </div>`;
}

/* ── Build sports page ───────────────────────────────────── */
function buildSportsPage(sport) {
  const filtered = sport
    ? LEAGUES.filter(l => l.sport === sport)
    : LEAGUES;

  // Sports page full view
  const sportsEl = document.getElementById('sports-matches-full');
  if (sportsEl) {
    sportsEl.innerHTML = filtered.length
      ? filtered.map(renderPanel).join('')
      : '<div style="padding:24px;color:var(--muted);text-align:center">No matches found for this sport.</div>';
  }

  // Home page panels
  const uclEl = document.getElementById('panel-ucl');
  const plEl  = document.getElementById('panel-pl');
  if (uclEl) {
    const ucl = LEAGUES[0];
    uclEl.innerHTML = ucl.matches.map(m => renderMatchRow(m, ucl.name)).join('');
  }
  if (plEl) {
    const pl = LEAGUES[1];
    plEl.innerHTML = pl.matches.slice(0,2).map(m => renderMatchRow(m, pl.name)).join('');
  }
}

/* ── Sport pill filter ───────────────────────────────────── */
function filterSport(sport, el) {
  document.querySelectorAll('.sport-pill').forEach(p => p.classList.remove('active'));
  if (el) el.classList.add('active');
  buildSportsPage(sport);
  // Navigate to sports page
  document.querySelectorAll('.nl').forEach(n => n.classList.remove('active'));
  const sportsNl = Array.from(document.querySelectorAll('.nl')).find(n => n.textContent.trim() === 'Sports');
  if (sportsNl) sportsNl.classList.add('active');
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const pg = document.getElementById('page-sports');
  if (pg) pg.classList.add('active');
}

/* ── Odds selection / betslip ────────────────────────────── */
function toggleOdd(el, id, match, selection, odd, league) {
  if (!el || el.classList.contains('unavailable')) return;

  const idx = betslip.findIndex(b => b.id === id);
  if (idx >= 0) {
    // Remove from betslip
    betslip.splice(idx, 1);
    el.classList.remove('selected');
  } else {
    // Add to betslip
    betslip.push({ id, match, selection, odd: parseFloat(odd), stake: '', league });
    el.classList.add('selected');
  }
  renderBetslip();
}

/* ── Render betslip ─────────────────────────────────────── */
function renderBetslip() {
  const body   = document.getElementById('betslip-body');
  const footer = document.getElementById('betslip-footer');
  const count  = document.getElementById('betslip-count');
  if (!body) return;

  if (count) count.textContent = betslip.length;

  if (betslip.length === 0) {
    body.innerHTML = `<div class="betslip-empty">
      <span class="betslip-empty-icon">📋</span>
      Select odds to add selections to your bet slip.
    </div>`;
    if (footer) footer.style.display = 'none';
    return;
  }

  body.innerHTML = betslip.map((b, i) => `
    <div class="betslip-item">
      <button class="betslip-item-remove" onclick="removeBetslipItem(${i})" title="Remove">✕</button>
      <div class="betslip-match">${b.match}</div>
      <div class="betslip-selection">${b.selection} — ${b.league}</div>
      <div class="betslip-odd">${b.odd.toFixed(2)}</div>
      <div class="betslip-stake">
        <input type="number" placeholder="Stake ($)" min="1" value="${b.stake}"
          oninput="updateStake(${i},this.value)" />
      </div>
    </div>`).join('');

  // Totals
  const totalOdds   = betslip.reduce((acc, b) => acc * b.odd, 1);
  const totalStake  = betslip.reduce((acc, b) => acc + (parseFloat(b.stake) || 0), 0);
  const potentialWin = totalStake * totalOdds;

  const totalOddsEl = document.getElementById('bs-total-odds');
  const winEl       = document.getElementById('bs-potential-win');
  if (totalOddsEl) totalOddsEl.textContent = totalOdds.toFixed(2);
  if (winEl) winEl.textContent = '$' + potentialWin.toFixed(2);

  if (footer) footer.style.display = 'block';
}

function removeBetslipItem(i) {
  const b = betslip[i];
  if (b) {
    // Deselect the odds button
    const btn = document.getElementById('odd-' + b.id);
    if (btn) btn.classList.remove('selected');
    betslip.splice(i, 1);
    renderBetslip();
  }
}

function updateStake(i, val) {
  if (betslip[i]) {
    betslip[i].stake = val;
    const totalOdds = betslip.reduce((acc, b) => acc * b.odd, 1);
    const totalStake = betslip.reduce((acc, b) => acc + (parseFloat(b.stake) || 0), 0);
    const winEl = document.getElementById('bs-potential-win');
    if (winEl) winEl.textContent = '$' + (totalStake * totalOdds).toFixed(2);
  }
}

function placeBetSlip() {
  if (!Auth.isLoggedIn()) {
    showToast('Please log in to place a bet', 'warning');
    openModal('login');
    return;
  }
  const totalStake = betslip.reduce((acc, b) => acc + (parseFloat(b.stake) || 0), 0);
  if (totalStake <= 0) {
    showToast('Please enter a stake amount', 'warning');
    return;
  }
  showToast(`Bet placed — $${totalStake.toFixed(2)} on ${betslip.length} selection${betslip.length > 1 ? 's' : ''} ✅`, 'success');

  // Clear betslip after placing
  document.querySelectorAll('.odd-btn.selected').forEach(b => b.classList.remove('selected'));
  betslip.length = 0;
  renderBetslip();
}

/* ── Sports tabs (legacy compatibility for data.js) ─────── */
function buildSportsTabsLegacy() {
  const tabsEl = document.getElementById('sports-tabs-full');
  if (!tabsEl) return;
  tabsEl.innerHTML = SPORTS_LIST.map((s, i) =>
    `<div class="sport-tab${i === 0 ? ' active' : ''}" onclick="switchSportTab(this,'${s}')">${s}</div>`
  ).join('');
}

function switchSportTab(el, sport) {
  el.parentNode.querySelectorAll('.sport-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  buildSportsPage(sport);
}

/* ── Init ────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  buildSportsPage(null); // all sports initially
  buildSportsTabsLegacy();

  // Override the legacy home-sports placeholder with proper panels
  const homeSpots = document.getElementById('home-sports');
  if (homeSpots) homeSpots.style.display = 'none'; // hidden — panels handle it

  // Animate inplay count
  setInterval(() => {
    const el = document.getElementById('inplay-count');
    if (el) {
      const n = 10 + Math.floor(Math.random() * 8);
      if (parseInt(el.textContent) !== n) el.textContent = n;
    }
  }, 8000);
});

/* ════════════════════════════════════════════════════════════════
   HOMEPAGE CAROUSEL — pure JS, no dependencies
   Appended to sportsbook.js to avoid touching other files.
════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  let current  = 0;
  const TOTAL  = 4;
  let timer    = null;
  let isDragging = false;
  let dragStartX = 0;

  function getTrack() { return document.getElementById('hp-carousel-track'); }
  function getDots()  { return document.querySelectorAll('.hp-dot'); }

  function goTo(index) {
    current = (index + TOTAL) % TOTAL;
    const track = getTrack();
    if (track) track.style.transform = `translateX(-${current * 100}%)`;

    getDots().forEach((d, i) => d.classList.toggle('active', i === current));
  }

  function next() { goTo(current + 1); }
  function prev() { goTo(current - 1); }

  function startTimer() {
    stopTimer();
    timer = setInterval(next, 5000);
  }
  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  // Expose to inline onclick handlers in the HTML
  window.hpCarouselNext = function () { next(); stopTimer(); startTimer(); };
  window.hpCarouselPrev = function () { prev(); stopTimer(); startTimer(); };
  window.hpGoTo         = function (i) { goTo(i); stopTimer(); startTimer(); };

  // Touch/swipe support
  function onDragStart(e) {
    isDragging = true;
    dragStartX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
    stopTimer();
  }
  function onDragEnd(e) {
    if (!isDragging) return;
    isDragging = false;
    const endX = e.type === 'touchend' ? e.changedTouches[0].clientX : e.clientX;
    const delta = dragStartX - endX;
    if (Math.abs(delta) > 40) {
      delta > 0 ? next() : prev();
    }
    startTimer();
  }

  // Pause on hover
  function attachCarousel() {
    const carousel = document.getElementById('hp-carousel');
    if (!carousel) return;

    carousel.addEventListener('mouseenter', stopTimer);
    carousel.addEventListener('mouseleave', startTimer);
    carousel.addEventListener('mousedown',  onDragStart);
    carousel.addEventListener('mouseup',    onDragEnd);
    carousel.addEventListener('touchstart', onDragStart, { passive: true });
    carousel.addEventListener('touchend',   onDragEnd);

    // Prevent text selection drag
    carousel.addEventListener('dragstart', e => e.preventDefault());

    goTo(0);
    startTimer();
  }

  // Init — wait for DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachCarousel);
  } else {
    attachCarousel();
  }
})();
