// ===== services/api.service.js =====
// Thin wrapper around the global apiFetch / API object.
// All backend calls go through here — no logic changes.
'use strict';

const DashService = {
  // Live balance + stats per role
  getDashboard: ()          => apiFetch('/dashboard'),

  // Users visible to me (RBAC-filtered by backend)
  getUsers: (params = {})   => apiFetch('/users?' + new URLSearchParams(params)),
  suspendUser: (id)         => apiFetch('/users/' + id + '/suspend', { method: 'PATCH' }),
  createUser: (data)        => apiFetch('/users',  { method: 'POST', body: JSON.stringify(data) }),

  // Agents
  getAgents: ()             => apiFetch('/agents'),
  createAgent: (data)       => apiFetch('/agents', { method: 'POST', body: JSON.stringify(data) }),

  // Credits
  getCreditBalance: ()      => apiFetch('/credits/balance'),
  deposit:  (to, amt, note) => apiFetch('/credits/deposit',  { method: 'POST', body: JSON.stringify({ to_user_id: to, amount: amt, note }) }),
  withdraw: (from, amt, note) => apiFetch('/credits/withdraw',{ method: 'POST', body: JSON.stringify({ from_user_id: from, amount: amt, note }) }),
  getCreditHistory: ()      => apiFetch('/credits/history'),

  // Transactions (visible to my role)
  getTransactions: (p = {}) => apiFetch('/transactions?' + new URLSearchParams(p)),

  // Set password (admin sets subordinate password)
  setPassword: (userId, newPassword) => apiFetch('/auth/set-password', {
    method: 'POST',
    body: JSON.stringify({ user_id: userId, new_password: newPassword }),
  }),

  // My live profile
  me: () => apiFetch('/auth/me'),
};
