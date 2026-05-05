// ===== Routes: /api/auth =====
// Username + password ONLY — email removed completely
'use strict';
const router  = require('express').Router();
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const db      = require('../database/db');
const { authenticate } = require('../middleware/auth');

const SECRET  = () => process.env.JWT_SECRET || 'casino_secret_777';

// ── POST /api/auth/login ──────────────────────────────────────
// Body: { username, password }
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password)
    return res.status(400).json({ error: 'Username and password are required' });

  const user = db.findByUsername(username.trim());

  if (!user || !bcrypt.compareSync(password, user.password))
    return res.status(401).json({ error: 'Invalid username or password' });

  if (user.status === 'suspended')
    return res.status(403).json({ error: 'Account suspended. Contact your manager.' });

  const token = jwt.sign(
    { id: user.id, role: user.role },
    SECRET(),
    { expiresIn: '7d' }
  );

  res.json({ token, user: db.safe(user) });
});

// ── POST /api/auth/register ───────────────────────────────────
// Public self-registration — creates a player only
// Body: { username, password }
router.post('/register', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password)
    return res.status(400).json({ error: 'Username and password are required' });
  if (password.length < 4)
    return res.status(400).json({ error: 'Password must be at least 4 characters' });

  try {
    // Self-registered players attach to the first cashier found
    const cashier  = db.users.find(u => u.role === 'cashier');
    const newUser  = db.createUser({
      username,
      password,
      role:     'user',
      parentId: cashier?.id ?? null,
      balance:  0,
    });

    const token = jwt.sign(
      { id: newUser.id, role: newUser.role },
      SECRET(),
      { expiresIn: '7d' }
    );

    res.status(201).json({ token, user: newUser });
  } catch (err) {
    res.status(409).json({ error: err.message });
  }
});

// ── GET /api/auth/me ──────────────────────────────────────────
// Always returns LIVE balance from DB — never from token
router.get('/me', authenticate, (req, res) => {
  const user = db.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: db.safe(user) });
});

// ── POST /api/auth/change-password ───────────────────────────
// Body: { current_password, new_password }
router.post('/change-password', authenticate, (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password)
    return res.status(400).json({ error: 'Both passwords required' });

  const user = db.findById(req.user.id);
  if (!bcrypt.compareSync(current_password, user.password))
    return res.status(401).json({ error: 'Current password is incorrect' });
  if (new_password.length < 4)
    return res.status(400).json({ error: 'Password must be at least 4 characters' });

  const bcrypt2 = require('bcryptjs');
  user.password = bcrypt2.hashSync(new_password, 10);
  res.json({ message: 'Password changed successfully' });
});

// ── POST /api/auth/set-password ───────────────────────────────
// Admin sets password for a subordinate (no old password needed)
// Body: { user_id, new_password }
router.post('/set-password', authenticate, (req, res) => {
  const { user_id, new_password } = req.body;
  if (!user_id || !new_password)
    return res.status(400).json({ error: 'user_id and new_password required' });

  const me     = db.findById(req.user.id);
  const target = db.findById(user_id);

  if (!target)
    return res.status(404).json({ error: 'User not found' });

  // Only managers can set passwords for users in their downline
  if (me.role !== 'owner' && !db.isDescendant(me.id, target.id))
    return res.status(403).json({ error: 'You can only change passwords for users under you' });

  // Owner can change anyone's; others can only change one level down
  if (me.role !== 'owner' && !db.isDirectChild(me.id, target.id))
    return res.status(403).json({ error: 'You can only change passwords for your direct subordinates' });

  if (new_password.length < 4)
    return res.status(400).json({ error: 'Password must be at least 4 characters' });

  const bcrypt3 = require('bcryptjs');
  target.password = bcrypt3.hashSync(new_password, 10);
  res.json({ message: `Password updated for ${target.username}` });
});

module.exports = router;
