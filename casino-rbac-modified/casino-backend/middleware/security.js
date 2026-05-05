// ===== Middleware: Security =====
'use strict';

// ── In-memory rate limiter (replace with Redis in prod) ───────
const rateLimitStore = new Map();

function rateLimit({ windowMs = 60000, max = 30, message = 'Too many requests' }) {
  return (req, res, next) => {
    const key   = req.ip + ':' + req.path.split('/')[2]; // per IP + route
    const now   = Date.now();
    const entry = rateLimitStore.get(key) || { count: 0, resetAt: now + windowMs };

    if (now > entry.resetAt) {
      entry.count   = 0;
      entry.resetAt = now + windowMs;
    }
    entry.count++;
    rateLimitStore.set(key, entry);

    res.setHeader('X-RateLimit-Limit',     max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - entry.count));

    if (entry.count > max) {
      return res.status(429).json({ error: message, retry_after: Math.ceil((entry.resetAt - now) / 1000) });
    }
    next();
  };
}

// ── Input sanitizer ───────────────────────────────────────────
function sanitize(req, res, next) {
  const clean = (val) => {
    if (typeof val !== 'string') return val;
    return val.trim().replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  };
  const deepClean = (obj) => {
    if (!obj || typeof obj !== 'object') return obj;
    for (const key of Object.keys(obj)) {
      if (typeof obj[key] === 'string') obj[key] = clean(obj[key]);
      else if (typeof obj[key] === 'object') deepClean(obj[key]);
    }
    return obj;
  };
  if (req.body)  deepClean(req.body);
  if (req.query) deepClean(req.query);
  next();
}

// ── Request logger ────────────────────────────────────────────
function logger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const ms      = Date.now() - start;
    const status  = res.statusCode;
    const color   = status >= 500 ? '31' : status >= 400 ? '33' : status >= 300 ? '36' : '32';
    const user    = req.user ? `[${req.user.username}:${req.user.role}]` : '[guest]';
    console.log(`\x1b[${color}m${req.method} ${req.path}\x1b[0m ${status} ${ms}ms ${user}`);
  });
  next();
}

// ── Security headers ──────────────────────────────────────────
function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options',  'nosniff');
  res.setHeader('X-Frame-Options',         'SAMEORIGIN');
  res.setHeader('X-XSS-Protection',        '1; mode=block');
  res.setHeader('Referrer-Policy',         'no-referrer-when-downgrade');
  next();
}

// ── Amount validator — used in credit routes ──────────────────
function validateAmount(req, res, next) {
  const amt = parseFloat(req.body?.amount);
  if (isNaN(amt) || amt <= 0) {
    return res.status(400).json({ error: 'Invalid amount. Must be a positive number.' });
  }
  if (amt > 1000000) {
    return res.status(400).json({ error: 'Amount exceeds maximum limit of $1,000,000' });
  }
  req.body.amount = parseFloat(amt.toFixed(2)); // normalize to 2 decimals
  next();
}

module.exports = { rateLimit, sanitize, logger, securityHeaders, validateAmount };
