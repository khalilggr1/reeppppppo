// ===== Routes: /api/reports =====
const router = require('express').Router();
const db = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.use(authorize('owner', 'super_agent'));

// ── GET /api/reports/summary ─────────────────────────────────
router.get('/summary', (req, res) => {
  const completedTxns = db.transactions.filter(t => t.status === 'completed');
  const totalDeposits    = completedTxns.filter(t => t.type === 'deposit').reduce((s, t) => s + t.amount, 0);
  const totalWithdrawals = completedTxns.filter(t => t.type === 'withdrawal').reduce((s, t) => s + t.amount, 0);

  res.json({
    ggr:                248540,
    total_bets:         94210,
    avg_bet:            26.40,
    avg_rtp:            96.2,
    total_deposits:     totalDeposits,
    total_withdrawals:  totalWithdrawals,
    active_players:     db.getPlayers().filter(u => u.status === 'active').length,
    total_players:      db.getPlayers().length,
  });
});

// ── GET /api/reports/providers ────────────────────────────────
router.get('/providers', (req, res) => {
  const data = [
    { provider: 'Pragmatic Play', category: 'Slots / Live', bets: 38400, ggr: 98200, rtp: 96.5, active_games: 120 },
    { provider: 'Evolution Gaming', category: 'Live Casino', bets: 22100, ggr: 74300, rtp: 97.1, active_games: 45 },
    { provider: 'Amatic',          category: 'Slots',        bets: 14800, ggr: 41600, rtp: 95.8, active_games: 82 },
    { provider: 'Sportsbook',      category: 'Sports',       bets: 18910, ggr: 34440, rtp: 94.2, active_games: null },
  ];
  res.json({ providers: data });
});

// ── GET /api/reports/revenue-by-day ──────────────────────────
router.get('/revenue-by-day', (req, res) => {
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const data = days.map(d => ({
    day: d,
    ggr: Math.round(Math.random() * 15000 + 5000),
    deposits: Math.round(Math.random() * 20000 + 8000),
    withdrawals: Math.round(Math.random() * 10000 + 3000),
  }));
  res.json({ data });
});

module.exports = router;
