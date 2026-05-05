// ===== 777Casino — Server v4.2 (GitSlotPark Integrated) =====
'use strict';
require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const path       = require('path');
const fs         = require('fs');
const http       = require('http');
const { Server } = require('socket.io');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingTimeout:  60000,
  pingInterval: 25000,
});
app.set('io', io);

// ── Security & middleware ────────────────────────────────────
const { rateLimit, sanitize, logger, securityHeaders } = require('./middleware/security');
app.use(securityHeaders);
app.use(cors({ origin: process.env.FRONTEND_URL || '*', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(sanitize);
app.use(logger);

// ── Resolve frontend folder ──────────────────────────────────
// Works regardless of whether the folders are named:
//   casino / casino-backend   (original zip layout)
//   build_casino / build_backend  (Claude build layout)
//   frontend / backend         (any custom rename)
function resolveFrontend() {
  const candidates = [
    path.join(__dirname, '../casino'),
    path.join(__dirname, '../build_casino'),
    path.join(__dirname, '../frontend'),
    path.join(__dirname, '../public'),
    // same folder as backend (monorepo / flat layout)
    path.join(__dirname, 'casino'),
    path.join(__dirname, 'public'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(path.join(p, 'index.html'))) {
      console.log(`  📁  Frontend found at: ${p}`);
      return p;
    }
  }
  console.warn('  ⚠️  Frontend folder not found — serving API only.');
  return null;
}

const FRONTEND_DIR = resolveFrontend();

// ── Static files ─────────────────────────────────────────────
if (FRONTEND_DIR) {
  app.use(express.static(FRONTEND_DIR));
  app.use('/admin', express.static(path.join(FRONTEND_DIR, 'admin')));
  // Redirect /admin and /admin/ → new dashboard
  app.get('/admin', (req, res) => res.redirect('/admin/dashboard.html'));
  app.get('/admin/', (req, res) => res.redirect('/admin/dashboard.html'));
}

// ── Routes ───────────────────────────────────────────────────
// Auth — rate limited
app.use('/api/auth',
  rateLimit({ windowMs: 60000, max: 20, message: 'Too many login attempts' }),
  require('./routes/auth')
);

// Core API
app.use('/api/credits',       require('./routes/credits'));
app.use('/api/dashboard',     require('./routes/dashboard'));
app.use('/api/users',         require('./routes/users'));
app.use('/api/agents',        require('./routes/agents'));
app.use('/api/transactions',  require('./routes/transactions'));
app.use('/api/games',         require('./routes/games'));
app.use('/api/bonuses',       require('./routes/bonuses'));
app.use('/api/reports',       require('./routes/reports'));
app.use('/api/settings',      require('./routes/settings'));
app.use('/api/kyc',           require('./routes/kyc'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/launch',        require('./routes/launch'));

// ── GitSlotPark Seamless Wallet Callbacks ────────────────────
// No JWT auth — GSP authenticates via MD5 signature in the body.
app.use('/api/gsp', require('./routes/gitslotpark'));

// ── Altenar Sportsbook Wallet Callbacks ──────────────────────
// /api/sportsbook/token       → JWT-authenticated, returns signed token
// /api/sportsbook/integration → called by Altenar (no JWT, action-based)
app.use('/api/sportsbook', require('./routes/sportsbook'));

// ── Health check ─────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  const db = require('./database/db');
  res.json({
    status:      'ok',
    version:     '4.2.0',
    users:       db.users.length,
    txns:        db.transactions.length,
    ws_clients:  io.engine.clientsCount,
    uptime:      Math.floor(process.uptime()) + 's',
    frontend_ok: !!FRONTEND_DIR,
    gsp_active:  !!(process.env.GSP_API_KEY && process.env.GSP_API_KEY !== 'your_api_key_here'),
    timestamp:   new Date().toISOString(),
  });
});

// ── SPA fallback — serve index.html for all non-API GET routes
// This fixes the {"error":"Route not found","path":"/"} error.
app.get('*', (req, res) => {
  // Don't intercept /api/* — let the 404 handler below handle those
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API route not found', path: req.path });
  }
  if (FRONTEND_DIR) {
    const indexFile = path.join(FRONTEND_DIR, 'index.html');
    if (fs.existsSync(indexFile)) {
      return res.sendFile(indexFile);
    }
  }
  res.status(404).json({ error: 'Frontend not found. Check folder structure.', path: req.path });
});

// ── Error handler ─────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// ── WebSocket ────────────────────────────────────────────────
require('./websocket/socket').initWebSocket(io);

// ── Start ────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  const gspReady = process.env.GSP_API_KEY && process.env.GSP_API_KEY !== 'your_api_key_here';
  console.log('\n╔══════════════════════════════════════════════╗');
  console.log('║     777Casino Backend v4.2 — GSP Ready      ║');
  console.log('╚══════════════════════════════════════════════╝');
  console.log(`\n  🌐  Casino    → http://localhost:${PORT}`);
  console.log(`  📊  Admin     → http://localhost:${PORT}/admin/dashboard.html  ⭐ NEW`);
  console.log(`  🔗  Health    → http://localhost:${PORT}/api/health`);
  console.log(`  ⚡  WebSocket → ws://localhost:${PORT}`);
  console.log(`  🎰  GSP       → /api/gsp/{authenticate|balance|debit|credit|refund|freespin}`);
  console.log(`  ${gspReady ? '✅' : '⚠️ '} GitSlotPark: ${gspReady ? 'CONFIGURED' : 'NOT configured (set GSP_API_KEY in .env)'}`);
  console.log('\n  Default accounts:');
  console.log('  owner@casino.com   / Admin1234!');
  console.log('  ali@casino.com     / Agent1234!  (Super Agent)');
  console.log('  sara@casino.com    / Agent1234!  (Agent)');
  console.log('  nadia@casino.com   / Cash1234!   (Cashier)');
  console.log('  karim@mail.com     / Player123!  (Player)\n');
});

module.exports = { app, io };
