// ===== 777Casino — WebSocket Server (Socket.IO) =====
const jwt = require('jsonwebtoken');
const db  = require('../database/db');

// Live stats state
let liveStats = {
  online_players:    247,
  active_bets:       1843,
  total_bet_today:   89420,
  biggest_win_today: 12500,
  jackpot:           148320.50,
};

// Live feed of recent wins (last 20)
let recentWins = [
  { player: 'ka***im', game: 'Gates of Olympus', amount: 4200, multiplier: '840x', time: new Date() },
  { player: 'sa***ra', game: 'Lightning Roulette', amount: 1800, multiplier: '36x', time: new Date() },
  { player: 'ah***ed', game: 'Sweet Bonanza', amount: 960, multiplier: '192x', time: new Date() },
];

function initWebSocket(io) {

  // ── Auth middleware ────────────────────────────────────────
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = db.findById(decoded.id);
        if (user) socket.user = user;
      } catch {}
    }
    next(); // Allow unauthenticated for public events
  });

  // ── Connection ────────────────────────────────────────────
  io.on('connection', (socket) => {
    const userId = socket.user?.id || 'guest';
    console.log(`[WS] connected: ${socket.user?.username || 'guest'} (${socket.id})`);

    // Send initial live stats
    socket.emit('stats:update', liveStats);
    socket.emit('wins:recent', recentWins.slice(0, 10));

    // Join user's personal room
    if (socket.user) {
      socket.join(`user:${socket.user.id}`);
      socket.join(`role:${socket.user.role}`);

      // Send personal balance
      socket.emit('balance:update', { balance: socket.user.balance });
    }

    // ── Subscribe to game room ───────────────────────────────
    socket.on('game:join', ({ gameId }) => {
      socket.join(`game:${gameId}`);
      socket.emit('game:joined', { gameId });
    });

    socket.on('game:leave', ({ gameId }) => {
      socket.leave(`game:${gameId}`);
    });

    // ── Chat (live casino) ───────────────────────────────────
    socket.on('chat:message', ({ gameId, message }) => {
      if (!socket.user) return socket.emit('error', { message: 'Login required to chat' });
      if (!message || message.trim().length === 0) return;
      if (message.length > 200) return;

      const msg = {
        id:       Date.now(),
        user:     socket.user.username,
        message:  message.trim().substring(0, 200),
        time:     new Date().toISOString(),
      };
      io.to(`game:${gameId}`).emit('chat:message', msg);
    });

    // ── Ping / keep alive ────────────────────────────────────
    socket.on('ping', () => socket.emit('pong', { time: Date.now() }));

    // ── Disconnect ───────────────────────────────────────────
    socket.on('disconnect', () => {
      console.log(`[WS] disconnected: ${socket.user?.username || 'guest'}`);
    });
  });

  // ── Broadcast live stats every 5s ────────────────────────
  setInterval(() => {
    // Simulate live changes
    liveStats.online_players  = Math.max(50,  liveStats.online_players  + Math.floor(Math.random()*10 - 5));
    liveStats.active_bets     = Math.max(100, liveStats.active_bets     + Math.floor(Math.random()*20 - 10));
    liveStats.total_bet_today += Math.floor(Math.random() * 500);
    liveStats.jackpot         += parseFloat((Math.random() * 50).toFixed(2));
    io.emit('stats:update', liveStats);
  }, 5000);

  // ── Broadcast random win every 8-15s ─────────────────────
  const games = ['Sweet Bonanza','Gates of Olympus','Lightning Roulette','Crazy Time','Book of Ra','Starburst','Wolf Gold'];
  const names = ['ka***im','sa***ra','ah***ed','yo***ef','na***ia','kh***il','mo***em','li***na'];

  setInterval(() => {
    const amount     = Math.floor(Math.random() * 5000 + 100);
    const multiplier = Math.floor(Math.random() * 500 + 2);
    const win = {
      player:     names[Math.floor(Math.random() * names.length)],
      game:       games[Math.floor(Math.random() * games.length)],
      amount,
      multiplier: `${multiplier}x`,
      time:       new Date().toISOString(),
    };
    recentWins.unshift(win);
    if (recentWins.length > 20) recentWins.pop();

    // Update biggest win
    if (amount > liveStats.biggest_win_today) liveStats.biggest_win_today = amount;

    io.emit('wins:new', win);
    io.emit('wins:recent', recentWins.slice(0, 10));
  }, Math.floor(Math.random() * 7000 + 8000));

  return io;
}

// ── Helpers — emit to specific user ──────────────────────────
function emitToUser(io, userId, event, data) {
  io.to(`user:${userId}`).emit(event, data);
}

// Emit balance update after deposit/withdraw
function emitBalanceUpdate(io, userId, balance) {
  emitToUser(io, userId, 'balance:update', { balance });
}

// Emit transaction notification
function emitTransactionNotif(io, userId, txn) {
  emitToUser(io, userId, 'notification', {
    type:    txn.status === 'completed' ? 'success' : txn.status === 'rejected' ? 'error' : 'info',
    title:   `${txn.type === 'deposit' ? 'Deposit' : 'Withdrawal'} ${txn.status}`,
    message: `$${txn.amount} ${txn.type} — ${txn.status}`,
    time:    new Date().toISOString(),
  });
}

// Emit to all admins
function emitToAdmins(io, event, data) {
  io.to('role:owner').to('role:super_agent').emit(event, data);
}

module.exports = { initWebSocket, emitToUser, emitBalanceUpdate, emitTransactionNotif, emitToAdmins };
