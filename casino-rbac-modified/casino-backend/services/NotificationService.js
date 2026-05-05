// ===== 777Casino — Notification Service =====
'use strict';
const { randomUUID } = require('crypto');

// In-memory notification store per user
const store = new Map(); // userId → Notification[]

const TYPES = {
  CREDIT_IN:      'credit_in',
  CREDIT_OUT:     'credit_out',
  ACCOUNT_STATUS: 'account_status',
  SYSTEM:         'system',
  WELCOME:        'welcome',
};

// ── Create and store a notification ──────────────────────────
function create(userId, { type, title, message, data = null }) {
  const notif = {
    id:         randomUUID(),
    type,
    title,
    message,
    data,
    read:       false,
    created_at: new Date().toISOString(),
  };
  const list = store.get(userId) || [];
  list.unshift(notif);
  if (list.length > 50) list.splice(50); // keep last 50
  store.set(userId, list);
  return notif;
}

// ── Get notifications for user ────────────────────────────────
function getForUser(userId, { unreadOnly = false } = {}) {
  const list = store.get(userId) || [];
  return unreadOnly ? list.filter(n => !n.read) : list;
}

// ── Mark as read ──────────────────────────────────────────────
function markRead(userId, notifId) {
  const list = store.get(userId) || [];
  const n = notifId === 'all'
    ? list.forEach(n => (n.read = true)) || list
    : list.find(n => n.id === notifId);
  if (n && notifId !== 'all') n.read = true;
  return true;
}

// ── Unread count ──────────────────────────────────────────────
function unreadCount(userId) {
  return (store.get(userId) || []).filter(n => !n.read).length;
}

// ── Emit via WebSocket + store ────────────────────────────────
function send(io, userId, payload) {
  const notif = create(userId, payload);
  if (io) {
    io.to(`user:${userId}`).emit('notification', notif);
    io.to(`user:${userId}`).emit('notif:count',  { count: unreadCount(userId) });
  }
  return notif;
}

// ── Broadcast to role ─────────────────────────────────────────
function broadcast(io, role, payload) {
  if (io) io.to(`role:${role}`).emit('notification', payload);
}

module.exports = { create, getForUser, markRead, unreadCount, send, broadcast, TYPES };
