// ===== 777Casino — API Client =====
// Frontend NEVER mutates balance locally.
// All balance values come from API responses only.
'use strict';

const API_BASE = 'http://localhost:5000/api';

const Auth = {
  getToken:   () => localStorage.getItem('casino_token'),
  setToken:   (t) => localStorage.setItem('casino_token', t),
  getUser:    () => { try { return JSON.parse(localStorage.getItem('casino_user') || 'null'); } catch { return null; } },
  setUser:    (u) => localStorage.setItem('casino_user', JSON.stringify(u)),
  isLoggedIn: () => !!localStorage.getItem('casino_token'),
  logout:     () => {
    localStorage.removeItem('casino_token');
    localStorage.removeItem('casino_user');
    window.location.href = '/';
  },
};

async function apiFetch(endpoint, options = {}) {
  const token   = Auth.getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  const res  = await fetch(API_BASE + endpoint, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

const API = {
  // ── Auth ──────────────────────────────────────────────────
  login:          (username, pass) => apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ username, password: pass }) }),
  register:       (data)        => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
  me:             ()            => apiFetch('/auth/me'),
  changePassword: (curr, next)  => apiFetch('/auth/change-password', { method: 'POST', body: JSON.stringify({ current_password: curr, new_password: next }) }),

  // ── Dashboard ─────────────────────────────────────────────
  dashboard: () => apiFetch('/dashboard'),

  // ── Credits ───────────────────────────────────────────────
  creditBalance:      ()                  => apiFetch('/credits/balance'),
  creditDeposit:      (to, amt, note)     => apiFetch('/credits/deposit',  { method: 'POST', body: JSON.stringify({ to_user_id: to, amount: amt, note }) }),
  creditWithdraw:     (from, amt, note)   => apiFetch('/credits/withdraw', { method: 'POST', body: JSON.stringify({ from_user_id: from, amount: amt, note }) }),
  creditHistory:      ()                  => apiFetch('/credits/history'),
  creditSubordinates: ()                  => apiFetch('/credits/subordinates'),

  // ── Users ─────────────────────────────────────────────────
  getUsers:    (p = {}) => apiFetch('/users?' + new URLSearchParams(p)),
  createUser:  (d)      => apiFetch('/users',          { method: 'POST',  body: JSON.stringify(d) }),
  updateUser:  (id, d)  => apiFetch('/users/' + id,    { method: 'PATCH', body: JSON.stringify(d) }),
  suspendUser: (id)     => apiFetch('/users/' + id + '/suspend', { method: 'PATCH' }),

  // ── Agents ────────────────────────────────────────────────
  getAgents:   () => apiFetch('/agents'),
  createAgent: (d) => apiFetch('/agents', { method: 'POST', body: JSON.stringify(d) }),

  // ── Transactions ─────────────────────────────────────────
  getTransactions:    (p = {}) => apiFetch('/transactions?' + new URLSearchParams(p)),
  approveTransaction: (id)     => apiFetch('/transactions/' + id + '/approve', { method: 'PATCH' }),
  rejectTransaction:  (id)     => apiFetch('/transactions/' + id + '/reject',  { method: 'PATCH' }),
  deposit:            (amt, method) => apiFetch('/transactions/deposit',  { method: 'POST', body: JSON.stringify({ amount: amt, method }) }),
  withdraw:           (amt, method) => apiFetch('/transactions/withdraw', { method: 'POST', body: JSON.stringify({ amount: amt, method }) }),

  // ── Games ─────────────────────────────────────────────────
  getGames:     (p = {}) => apiFetch('/games?' + new URLSearchParams(p)),
  getProviders: ()       => apiFetch('/games/providers'),

  // ── Game Launch (GitSlotPark) ─────────────────────────────
  // Returns { gameUrl, sessionId, provider, gameId, balance }
  launchGame: (gameId, provider, currency = 'USD', lang = 'en') =>
    apiFetch('/launch', { method: 'POST', body: JSON.stringify({ gameId, provider, currency, lang }) }),
  getProviderGames: () => apiFetch('/launch/providers'),

  // ── Bonuses ───────────────────────────────────────────────
  getBonuses: ()      => apiFetch('/bonuses'),
  claimBonus: (id)    => apiFetch('/bonuses/' + id + '/claim', { method: 'POST' }),

  // ── Settings ──────────────────────────────────────────────
  getSettings:  ()  => apiFetch('/settings'),
  saveSettings: (d) => apiFetch('/settings', { method: 'PATCH', body: JSON.stringify(d) }),

  // ── KYC ───────────────────────────────────────────────────
  submitKyc:   (type, file_path) => apiFetch('/kyc/submit', { method: 'POST', body: JSON.stringify({ type, file_path }) }),
  getMyKyc:    ()               => apiFetch('/kyc/my'),

  // ── Notifications ─────────────────────────────────────────
  getNotifications: () => apiFetch('/notifications'),
  markNotifRead:    (id) => apiFetch('/notifications/' + id + '/read', { method: 'PATCH' }),
};

// ── Toast helper ──────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const el = document.getElementById('casino-toast');
  if (el) el.remove();
  const c = { success: '#1D9E75', error: '#E24B4A', info: '#534AB7', warning: '#BA7517' };
  const t = document.createElement('div');
  t.id = 'casino-toast';
  t.style.cssText = `position:fixed;bottom:24px;right:24px;background:${c[type] || c.info};color:#fff;padding:12px 18px;border-radius:10px;font-size:13px;font-weight:500;z-index:9999;max-width:320px;box-shadow:0 4px 20px rgba(0,0,0,.4);`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

function showLoading(el, text = '...') { if (!el) return; el._orig = el.innerHTML; el.innerHTML = text; el.disabled = true; }
function hideLoading(el) { if (!el || !el._orig) return; el.innerHTML = el._orig; el.disabled = false; }
