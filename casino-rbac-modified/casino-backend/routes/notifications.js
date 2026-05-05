// ===== Routes: /api/notifications =====
'use strict';
const router  = require('express').Router();
const { authenticate } = require('../middleware/auth');
const notifSvc = require('../services/NotificationService');

router.use(authenticate);

// GET /api/notifications — my notifications
router.get('/', (req, res) => {
  const { unread } = req.query;
  const list  = notifSvc.getForUser(req.user.id, { unreadOnly: unread === 'true' });
  const count = notifSvc.unreadCount(req.user.id);
  res.json({ notifications: list, unread_count: count });
});

// PATCH /api/notifications/:id/read — mark one or all as read
router.patch('/:id/read', (req, res) => {
  notifSvc.markRead(req.user.id, req.params.id);
  res.json({ success: true, unread_count: notifSvc.unreadCount(req.user.id) });
});

// DELETE /api/notifications — clear all
router.delete('/', (req, res) => {
  notifSvc.markRead(req.user.id, 'all');
  res.json({ success: true });
});

module.exports = router;
