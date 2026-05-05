// ===== Admin Panel — Real-time WebSocket updates =====

let adminSocket = null;

function initAdminSocket() {
  const token = Auth.getToken();
  if (!token) return;

  const script = document.createElement('script');
  script.src = 'https://cdn.jsdelivr.net/npm/socket.io-client@4.7.2/dist/socket.io.min.js';
  script.onload = () => connectAdminSocket(token);
  document.head.appendChild(script);
}

function connectAdminSocket(token) {
  adminSocket = window.io('http://localhost:5000', {
    auth: { token },
    transports: ['websocket', 'polling'],
  });

  adminSocket.on('connect', () => {
    showToast('Real-time connected ⚡', 'info');
    updateWsIndicator(true);
  });

  adminSocket.on('disconnect', () => updateWsIndicator(false));

  // Live stats update
  adminSocket.on('stats:update', (stats) => {
    // Update dashboard stat cards if visible
    const onlineEl = document.getElementById('live-online');
    const betsEl   = document.getElementById('live-bets');
    const jackEl   = document.getElementById('live-jackpot');
    if (onlineEl) onlineEl.textContent = stats.online_players?.toLocaleString();
    if (betsEl)   betsEl.textContent   = stats.active_bets?.toLocaleString();
    if (jackEl)   jackEl.textContent   = '$' + (stats.jackpot || 0).toLocaleString('en', { minimumFractionDigits: 2 });
  });

  // New win notification
  adminSocket.on('wins:new', (win) => {
    showToast(`🎉 ${win.player} won $${win.amount.toLocaleString()} on ${win.game}`, 'success');
  });
}

function updateWsIndicator(connected) {
  const dot = document.getElementById('ws-status-dot');
  const lbl = document.getElementById('ws-status-lbl');
  if (dot) dot.style.background = connected ? '#1D9E75' : '#E24B4A';
  if (lbl) lbl.textContent = connected ? 'Live' : 'Offline';
}

// Add WS indicator to topbar when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  const tbRight = document.querySelector('.tb-right');
  if (tbRight) {
    const indicator = document.createElement('div');
    indicator.style.cssText = 'display:flex;align-items:center;gap:5px;font-size:11px;color:var(--text2)';
    indicator.innerHTML = `
      <span id="ws-status-dot" style="width:7px;height:7px;border-radius:50%;background:#888;flex-shrink:0"></span>
      <span id="ws-status-lbl">Connecting</span>
    `;
    tbRight.insertBefore(indicator, tbRight.firstChild);
  }
  initAdminSocket();
});
