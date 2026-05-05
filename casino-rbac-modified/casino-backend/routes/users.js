// ===== Routes: /api/users =====
// Each role can ONLY create the next level down.
// Each role sees ONLY users in their own downline.
// NO email anywhere.
'use strict';
const router = require('express').Router();
const db     = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

// ─────────────────────────────────────────────────────────────
// GET /api/users
// Returns users visible to the logged-in role:
//   owner       → everyone
//   super_agent → their agents, cashiers, players
//   agent       → their cashiers, players
//   cashier     → their players only
//   user        → 403
// ─────────────────────────────────────────────────────────────
router.get('/', authorize('owner','super_agent','agent','cashier'), (req, res) => {
  const { role, status, search, page = 1, limit = 50 } = req.query;

  // Visible users = all descendants of me (or everyone for owner)
  let list = db.visibleTo(req.user.id);

  // Optional filters
  if (role)   list = list.filter(u => u.role === role);
  if (status) list = list.filter(u => u.status === status);
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(u => u.username.toLowerCase().includes(q));
  }

  const total    = list.length;
  const lim      = parseInt(limit);
  const pg       = parseInt(page);
  const start    = (pg - 1) * lim;
  const paginated = list.slice(start, start + lim).map(u => db.safe(u));

  res.json({
    users:  paginated,
    total,
    page:   pg,
    pages:  Math.ceil(total / lim),
  });
});

// ─────────────────────────────────────────────────────────────
// GET /api/users/tree
// Returns a recursive hierarchy tree rooted at the logged-in user.
//   owner       → full tree (all users under owner)
//   others      → subtree rooted at themselves
// Response: { tree: { ...user, children: [ { ...user, children: [...] } ] } }
// ─────────────────────────────────────────────────────────────
router.get('/tree', authorize('owner','super_agent','agent','cashier'), (req, res) => {
  const tree = db.buildTree(req.user.id);
  res.json({ tree });
});

// ─────────────────────────────────────────────────────────────
// GET /api/users/:id
// View a specific user — only if they are in your downline
// ─────────────────────────────────────────────────────────────
router.get('/:id', authorize('owner','super_agent','agent','cashier'), (req, res) => {
  const me     = db.findById(req.user.id);
  const target = db.findById(req.params.id);

  if (!target) return res.status(404).json({ error: 'User not found' });

  const canSee = me.role === 'owner' || db.isDescendant(me.id, target.id);
  if (!canSee) return res.status(403).json({ error: 'Access denied' });

  res.json({ user: db.safe(target) });
});

// ─────────────────────────────────────────────────────────────
// POST /api/users
// Create a user — role must be exactly one level below creator
// Body: { username, password, role, balance? }
// ─────────────────────────────────────────────────────────────
router.post('/', authorize('owner','super_agent','agent','cashier'), (req, res) => {
  const { username, password, role, balance = 0 } = req.body;
  const me = db.findById(req.user.id);

  // Validate role
  if (!role)
    return res.status(400).json({ error: 'Role is required' });
  if (!db.canCreate(me.role, role))
    return res.status(403).json({
      error: `A ${me.role.replace('_',' ')} cannot create a ${role.replace('_',' ')}.`,
      allowed: db.CREATION_RULES[me.role],
    });

  // Validate fields
  if (!username || !password)
    return res.status(400).json({ error: 'Username and password are required' });

  try {
    const newUser = db.createUser({
      username,
      password,
      role,
      parentId: me.id,
      balance: 0,   // always start at 0 — use /credits/deposit to add balance
    });

    res.status(201).json({
      user:    newUser,
      message: `${role.replace('_',' ')} "${username}" created successfully`,
    });
  } catch (err) {
    res.status(409).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────
// PATCH /api/users/:id
// Update username or status — only for direct subordinates
// Body: { username?, status? }
// ─────────────────────────────────────────────────────────────
router.patch('/:id', authorize('owner','super_agent','agent','cashier'), (req, res) => {
  const me     = db.findById(req.user.id);
  const target = db.findById(req.params.id);

  if (!target) return res.status(404).json({ error: 'User not found' });

  const canEdit = me.role === 'owner' || db.isDescendant(me.id, target.id);
  if (!canEdit) return res.status(403).json({ error: 'Access denied' });

  // Only safe fields — no direct balance edit (use /credits)
  const allowed = ['username','status'];
  allowed.forEach(f => {
    if (req.body[f] !== undefined) target[f] = req.body[f];
  });

  res.json({ user: db.safe(target), message: 'User updated' });
});

// ─────────────────────────────────────────────────────────────
// PATCH /api/users/:id/suspend
// Toggle suspend/active — must be in your downline
// ─────────────────────────────────────────────────────────────
router.patch('/:id/suspend', authorize('owner','super_agent','agent','cashier'), (req, res) => {
  const me     = db.findById(req.user.id);
  const target = db.findById(req.params.id);

  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'owner') return res.status(403).json({ error: 'Cannot suspend the owner' });

  const canEdit = me.role === 'owner' || db.isDescendant(me.id, target.id);
  if (!canEdit) return res.status(403).json({ error: 'Access denied' });

  target.status = target.status === 'suspended' ? 'active' : 'suspended';
  res.json({ status: target.status, message: `User ${target.status}` });
});

// ─────────────────────────────────────────────────────────────
// DELETE /api/users/:id — owner only
// ─────────────────────────────────────────────────────────────
router.delete('/:id', authorize('owner'), (req, res) => {
  const idx = db.users.findIndex(u => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'User not found' });
  if (db.users[idx].role === 'owner')
    return res.status(403).json({ error: 'Cannot delete the owner' });
  db.users.splice(idx, 1);
  res.json({ message: 'User deleted' });
});

module.exports = router;
