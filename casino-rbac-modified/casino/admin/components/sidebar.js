// ===== components/sidebar.js =====
'use strict';

// Nav items visible per role
const NAV_ITEMS = [
  {
    section: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard',  icon: '⬛', roles: ['owner','super_agent','agent','cashier','user'] },
    ]
  },
  {
    section: 'Finance',
    items: [
      { id: 'credits',      label: 'Credits',       icon: '💳', roles: ['owner','super_agent','agent','cashier'] },
      { id: 'transactions', label: 'Transactions',  icon: '📋', roles: ['owner','super_agent','agent','cashier'] },
    ]
  },
  {
    section: 'Management',
    items: [
      { id: 'users',    label: 'Users',    icon: '👥', roles: ['owner','super_agent','agent','cashier'] },
      { id: 'agents',   label: 'Agents',   icon: '🤝', roles: ['owner','super_agent','agent'] },
      { id: 'history',  label: 'Activity', icon: '🕐', roles: ['owner','super_agent','agent','cashier'] },
    ]
  },
  {
    section: 'Casino',
    items: [
      { id: 'games',   label: 'Games',    icon: '🎰', roles: ['owner'] },
      { id: 'bonuses', label: 'Bonuses',  icon: '🎁', roles: ['owner','super_agent'] },
    ]
  },
  {
    section: 'System',
    items: [
      { id: 'settings', label: 'Settings', icon: '⚙️', roles: ['owner'] },
    ]
  },
];

const ROLE_ICONS = {
  owner:       '👑',
  super_agent: '🌟',
  agent:       '🎯',
  cashier:     '💼',
  user:        '🎮',
};

function buildSidebar(user, activePage) {
  const role = user?.role || 'user';

  const navHtml = NAV_ITEMS.map(section => {
    const visibleItems = section.items.filter(item => item.roles.includes(role));
    if (!visibleItems.length) return '';

    return `
    <div class="nav-section-label">${section.section}</div>
    ${visibleItems.map(item => `
      <button class="nav-item ${activePage === item.id ? 'active' : ''}"
              onclick="navigateTo('${item.id}')"
              data-page="${item.id}">
        <span class="nav-icon">${item.icon}</span>
        <span>${item.label}</span>
        ${item.id === 'transactions' ? '<span class="nav-badge" id="txn-badge" style="display:none">!</span>' : ''}
      </button>
    `).join('')}`;
  }).join('');

  return `
  <aside class="sidebar" id="sidebar">
    <!-- Logo -->
    <div class="sb-logo">
      <div style="display:flex;align-items:center;gap:8px">
        <div class="logo-mark">7</div>
        <div>
          <div class="logo-name">777Casino</div>
          <div class="logo-tagline">Back Office</div>
        </div>
      </div>
    </div>

    <!-- User profile -->
    <div class="sb-user">
      <div class="sb-user-avatar">${ROLE_ICONS[role] || '👤'}</div>
      <div class="sb-user-info">
        <div class="sb-user-name">${user?.username || '—'}</div>
        <div class="sb-user-role">${ROLE_COLORS[role]?.label || role}</div>
      </div>
    </div>

    <!-- Balance pill -->
    <div class="sb-balance">
      <span class="sb-balance-label">Balance</span>
      <span class="sb-balance-value" id="sidebar-balance">${fmt(user?.balance)}</span>
    </div>

    <!-- Navigation -->
    <nav class="sb-nav" role="navigation">${navHtml}</nav>

    <!-- Logout -->
    <div class="sb-footer">
      <button class="nav-item" onclick="Auth.logout()" style="width:100%;color:var(--danger)">
        <span>🚪</span>
        <span>Logout</span>
      </button>
    </div>
  </aside>`;
}
