// ===== Routes: /api/agents =====
// Unified route for creating and managing all non-player roles.
// Each role can only create the level directly below them.
'use strict';
const router = require('express').Router();
const db     = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.use(authorize('owner','super_agent','agent','cashier'));

// ─────────────────────────────────────────────────────────────
// GET /api/agents
// Returns direct children of the logged-in user
// ─────────────────────────────────────────────────────────────
router.get('/', (req, res) => {
  const children = db.getChildren(req.user.id);
  res.json({
    agents:     children.map(c => db.safe(c)),
    total:      children.length,
  });
});

// ─────────────────────────────────────────────────────────────
// POST /api/agents
// Create a direct subordinate (role must be one level below)
// Body: { username, password, role }
// ─────────────────────────────────────────────────────────────
router.post('/', (req, res) => {
  const { username, password, role } = req.body;
  const me = db.findById(req.user.id);

  if (!username || !password || !role)
    return res.status(400).json({ error: 'username, password and role are required' });

  if (!db.canCreate(me.role, role))
    return res.status(403).json({
      error:   `A ${me.role.replace('_',' ')} cannot create a ${role.replace('_',' ')}.`,
      allowed: db.CREATION_RULES[me.role],
    });

  try {
    const newUser = db.createUser({
      username,
      password,
      role,
      parentId: me.id,
      balance:  0,
    });
    res.status(201).json({
      user:    newUser,
      message: `${role.replace('_',' ')} "${username}" created`,
    });
  } catch (err) {
    res.status(409).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/agents/:id
// ─────────────────────────────────────────────────────────────
router.get('/:id', (req, res) => {
  const me     = db.findById(req.user.id);
  const target = db.findById(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const canSee = me.role === 'owner' || db.isDescendant(me.id, target.id);
  if (!canSee) return res.status(403).json({ error: 'Access denied' });

  res.json({ user: db.safe(target) });
});

// ─────────────────────────────────────────────────────────────
// PATCH /api/agents/:id
// Update status only (no direct balance edit — use /credits)
// ─────────────────────────────────────────────────────────────
router.patch('/:id', (req, res) => {
  const me     = db.findById(req.user.id);
  const target = db.findById(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const canEdit = me.role === 'owner' || db.isDirectChild(me.id, target.id);
  if (!canEdit) return res.status(403).json({ error: 'You can only edit your direct subordinates' });

  if (req.body.status !== undefined) target.status = req.body.status;
  if (req.body.username !== undefined) {
    if (db.findByUsername(req.body.username) && db.findByUsername(req.body.username).id !== target.id)
      return res.status(409).json({ error: 'Username already taken' });
    target.username = req.body.username;
  }

  res.json({ user: db.safe(target), message: 'Updated' });
});

// ─────────────────────────────────────────────────────────────
// DELETE /api/agents/:id — owner only
// ─────────────────────────────────────────────────────────────
router.delete('/:id', authorize('owner'), (req, res) => {
  const idx = db.users.findIndex(u => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  if (db.users[idx].role === 'owner') return res.status(403).json({ error: 'Cannot delete owner' });
  db.users.splice(idx, 1);
  res.json({ message: 'Deleted' });
});

module.exports = router;
