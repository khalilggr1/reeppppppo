// ===== Routes: /api/launch — Game Launch =====
// For GitSlotPark: creates a session token and returns the iFrame URL.
// For other providers: returns a demo URL directly.
'use strict';

const router          = require('express').Router();
const { randomUUID: uuidv4 } = require('crypto');
const db              = require('../database/db');
const { authenticate } = require('../middleware/auth');
const providerManager = require('../providers/ProviderManager');

router.use(authenticate);

// ── POST /api/launch — get game launch URL ────────────────────
router.post('/', async (req, res) => {
  try {
    const { gameId, provider, currency = 'USD', lang = 'en' } = req.body;

    if (!gameId || !provider)
      return res.status(400).json({ error: 'gameId and provider are required' });

    const user = db.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (user.status !== 'active')
      return res.status(403).json({ error: 'Account is not active. Complete KYC first.' });

    // playerToken is only used by legacy providers;
    // GitSlotPark generates its own token inside ProviderManager.launchGame()
    const playerToken = uuidv4();

    const launchData = await providerManager.launchGame({
      providerName: provider,
      gameId,
      playerId:     user.id,
      playerToken,
      currency:     user.currency || currency,
      lang,
      returnUrl:    process.env.FRONTEND_URL || 'http://localhost:5000',
    });

    // Log the session
    db.transactions.unshift({
      id:           uuidv4(),
      player_id:    user.id,
      username:     user.username,
      type:         'game_session',
      game_id:      gameId,
      provider,
      session_token: launchData.sessionId,
      status:        'active',
      created_at:   new Date().toISOString(),
    });

    res.json({
      ...launchData,
      player_id: user.id,
      balance:   parseFloat((user.balance / 100).toFixed(2)),
    });
  } catch (err) {
    console.error('[/api/launch]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/launch/providers — list all provider games ───────
router.get('/providers', async (req, res) => {
  try {
    const games = await providerManager.getAllGames();
    res.json({ games, total: games.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
