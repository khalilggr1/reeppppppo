// ===== components/ui.js =====
// Pure render helpers — zero backend logic.
// Every function returns an HTML string or DOM element.
'use strict';

// ─── Color system ─────────────────────────────────────────────
const ROLE_COLORS = {
  owner:       { bg: '#f0edff', text: '#4c3fb5', dot: '#6c5ce7', label: 'Owner'       },
  super_agent: { bg: '#e0f3ff', text: '#0369a1', dot: '#0ea5e9', label: 'Super Agent' },
  agent:       { bg: '#dcfce7', text: '#15803d', dot: '#22c55e', label: 'Agent'       },
  cashier:     { bg: '#fef3c7', text: '#92400e', dot: '#f59e0b', label: 'Cashier'     },
  user:        { bg: '#f1f5f9', text: '#475569', dot: '#94a3b8', label: 'Player'      },
};

const STATUS_COLORS = {
  active:    { bg: '#dcfce7', text: '#15803d', label: 'Active'    },
  suspended: { bg: '#fee2e2', text: '#991b1b', label: 'Suspended' },
  kyc_pending:{ bg: '#fef3c7', text: '#92400e', label: 'KYC'     },
};

// ─── Badges ───────────────────────────────────────────────────
function roleBadge(role) {
  const c = ROLE_COLORS[role] || ROLE_COLORS.user;
  return `<span class="badge" style="background:${c.bg};color:${c.text}">
    <span style="width:6px;height:6px;border-radius:50%;background:${c.dot};display:inline-block;margin-right:4px"></span>
    ${c.label}
  </span>`;
}

function statusBadge(status) {
  const c = STATUS_COLORS[status] || STATUS_COLORS.active;
  return `<span class="badge" style="background:${c.bg};color:${c.text}">${c.label}</span>`;
}

function typeBadge(type) {
  const map = {
    credit_in:  { bg:'#dcfce7', text:'#15803d', label:'↓ Received' },
    credit_out: { bg:'#fee2e2', text:'#991b1b', label:'↑ Sent'     },
  };
  const c = map[type] || { bg:'#f1f5f9', text:'#475569', label: type };
  return `<span class="badge" style="background:${c.bg};color:${c.text}">${c.label}</span>`;
}

// ─── Money formatter ──────────────────────────────────────────
function fmt(v) {
  return '$' + parseFloat(v || 0).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ─── Relative time ────────────────────────────────────────────
function relTime(iso) {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)   return 'Just now';
  if (m < 60)  return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30)  return `${d}d ago`;
  return new Date(iso).toLocaleDateString('en', { day:'numeric', month:'short', year:'numeric' });
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en', { day:'numeric', month:'short', year:'numeric' });
}

// ─── Avatar initials ──────────────────────────────────────────
function avatarHtml(username, role, size = 32) {
  const c = ROLE_COLORS[role] || ROLE_COLORS.user;
  const initials = (username || '?').substring(0, 2).toUpperCase();
  return `<div class="avatar" style="width:${size}px;height:${size}px;border-radius:50%;background:${c.bg};color:${c.text};display:flex;align-items:center;justify-content:center;font-size:${Math.floor(size*0.35)}px;font-weight:700;flex-shrink:0">${initials}</div>`;
}

// ─── Stat card ────────────────────────────────────────────────
function statCard({ label, value, icon, color = '#6c5ce7', sub = '', trend = null }) {
  const trendHtml = trend !== null
    ? `<span style="font-size:11px;color:${trend >= 0 ? '#15803d' : '#991b1b'};font-weight:600">${trend >= 0 ? '↑' : '↓'} ${Math.abs(trend)}%</span>`
    : '';
  return `
  <div class="stat-card fade-in">
    <div style="display:flex;align-items:flex-start;justify-content:space-between">
      <div>
        <div class="stat-label">${label}</div>
        <div class="stat-value">${value}</div>
        ${sub ? `<div style="font-size:12px;color:var(--muted);margin-top:4px">${sub}</div>` : ''}
        ${trendHtml}
      </div>
      <div class="stat-icon" style="background:${color}20;color:${color}">${icon}</div>
    </div>
  </div>`;
}

// ─── Table builder ────────────────────────────────────────────
function buildTable({ id, columns, rows, emptyMsg = 'No data found', loading = false }) {
  if (loading) {
    return `<div class="table-wrap"><table class="data-table">
      <thead><tr>${columns.map(c => `<th>${c.label}</th>`).join('')}</tr></thead>
      <tbody>${Array.from({ length: 5 }).map(() => `
        <tr>${columns.map(() => `<td><div class="skel-line"></div></td>`).join('')}</tr>
      `).join('')}</tbody>
    </table></div>`;
  }
  if (!rows || !rows.length) {
    return `<div class="empty-state">
      <div style="font-size:40px;margin-bottom:12px">📭</div>
      <div style="font-weight:600;color:var(--heading);margin-bottom:4px">${emptyMsg}</div>
    </div>`;
  }
  return `<div class="table-wrap"><table class="data-table" ${id ? `id="${id}"` : ''}>
    <thead><tr>${columns.map(c => `<th>${c.label}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row => `<tr>${columns.map(c =>
      `<td ${c.nowrap !== false ? 'style="white-space:nowrap"' : ''}>${c.render ? c.render(row) : (row[c.key] ?? '—')}</td>`
    ).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

// ─── Modal ────────────────────────────────────────────────────
function openModal(id) {
  const el = document.getElementById(id);
  if (el) { el.classList.add('open'); }
}
function closeModal(id) {
  const el = document.getElementById(id);
  if (el) { el.classList.remove('open'); }
}

function modalHtml({ id, title, body, footer = '' }) {
  return `
  <div class="modal-overlay" id="${id}">
    <div class="modal-box slide-up">
      <div class="modal-hdr">
        <span class="modal-title">${title}</span>
        <button class="modal-close" onclick="closeModal('${id}')">
          <svg viewBox="0 0 16 16" width="16" height="16"><path d="M12 4L4 12M4 4l8 8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
      </div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
    </div>
  </div>`;
}

// ─── Toast ────────────────────────────────────────────────────
function showToast(message, type = 'success', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const id    = 'toast-' + Date.now();
  const icons = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.id = id;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-msg">${message}</span>
    <button class="toast-close" onclick="document.getElementById('${id}')?.remove()">✕</button>`;
  container.appendChild(toast);
  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 350);
  }, duration);
}

// ─── Loading button helper ────────────────────────────────────
function btnLoading(btn, text = 'Loading…') {
  if (!btn) return;
  btn._orig    = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="spin"></span>${text}`;
}
function btnReset(btn) {
  if (!btn || !btn._orig) return;
  btn.innerHTML = btn._orig;
  btn.disabled  = false;
}

// ─── Form helpers ─────────────────────────────────────────────
function formField({ id, label, type = 'text', placeholder = '', required = false, options = null }) {
  const inputHtml = options
    ? `<select id="${id}" class="form-input" ${required ? 'required' : ''}>
        ${options.map(o => `<option value="${o.value}">${o.label}</option>`).join('')}
       </select>`
    : `<input id="${id}" type="${type}" class="form-input" placeholder="${placeholder}" ${required ? 'required' : ''} />`;
  return `<div class="form-group">
    <label class="form-label" for="${id}">${label}${required ? ' <span style="color:#ef4444">*</span>' : ''}</label>
    ${inputHtml}
  </div>`;
}
