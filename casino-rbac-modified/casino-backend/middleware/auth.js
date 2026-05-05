// ===== Middleware: Auth & RBAC Guard =====
'use strict';
const jwt = require('jsonwebtoken');
const db  = require('../database/db');

const SECRET = () => process.env.JWT_SECRET || 'casino_secret_777';

// ── Verify JWT and attach user ────────────────────────────────
const authenticate = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer '))
    return res.status(401).json({ error: 'No token provided. Please login.' });

  const token = header.split(' ')[1];
  try {
    const decoded = jwt.verify(token, SECRET());
    const user    = db.findById(decoded.id);
    if (!user)
      return res.status(401).json({ error: 'User no longer exists.' });
    if (user.status === 'suspended')
      return res.status(403).json({ error: 'Account suspended. Contact your manager.' });
    req.user = user;          // full user object (live from DB)
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token. Please login again.' });
  }
};

// ── Role guard ────────────────────────────────────────────────
// Usage: authorize('owner', 'super_agent')
const authorize = (...roles) => (req, res, next) => {
  if (!req.user)
    return res.status(401).json({ error: 'Not authenticated' });
  if (!roles.includes(req.user.role))
    return res.status(403).json({
      error:    `Access denied. Required: [${roles.join(', ')}]. You are: ${req.user.role}`,
      required: roles,
      current:  req.user.role,
    });
  next();
};

// ── Hierarchy guard ───────────────────────────────────────────
// Ensures the target user (req.params.id or req.body.user_id)
// is in the logged-in user's downline.
const authorizeForTarget = (getTargetId = req => req.params.id) => (req, res, next) => {
  const me       = req.user;
  const targetId = getTargetId(req);
  if (!targetId) return res.status(400).json({ error: 'Target user ID required' });
  if (me.role === 'owner' || db.isDescendant(me.id, targetId)) return next();
  return res.status(403).json({ error: 'Access denied — user is not in your hierarchy' });
};

// Role level helper
const ROLE_LEVEL = { owner: 4, super_agent: 3, agent: 2, cashier: 1, user: 0 };
const hasLevel   = (userRole, minRole) =>
  (ROLE_LEVEL[userRole] || 0) >= (ROLE_LEVEL[minRole] || 0);

module.exports = { authenticate, authorize, authorizeForTarget, hasLevel, ROLE_LEVEL };
