// ===== GitSlotPark — Game Launch Provider =====
// Handles outgoing API calls TO GitSlotPark to get game launch URLs.
// The callback route (routes/gitslotpark.js) handles INCOMING calls FROM GitSlotPark.
'use strict';

const crypto         = require('crypto');
const { playerSessions } = require('../routes/gitslotpark');

class GitSlotPark {
  constructor() {
    this.name        = 'GitSlotPark';
    this.apiKey      = process.env.GSP_API_KEY      || '';
    this.apiSecret   = process.env.GSP_API_SECRET   || '';
    this.apiUrl      = process.env.GSP_API_URL      || 'https://api.gitslotpark.com';
    this.callbackUrl = process.env.GSP_CALLBACK_URL || 'https://your-casino.com/api/gsp';
  }

  // MD5 signature for outgoing requests: MD5(sorted_params + api_secret)
  sign(params) {
    const str = Object.keys(params)
      .sort()
      .map(k => `${k}=${params[k]}`)
      .join('&') + this.apiSecret;
    return crypto.createHash('md5').update(str).digest('hex').toUpperCase();
  }

  // Create a session token for the player and register it in the session store.
  // GitSlotPark will send this token with every callback so we can identify the player.
  createPlayerToken(userId) {
    const token = crypto.randomUUID();
    playerSessions.set(token, userId);
    // Auto-expire after 8 hours
    setTimeout(() => playerSessions.delete(token), 8 * 60 * 60 * 1000);
    return token;
  }

  // Get the game launch URL from GitSlotPark.
  // Returns { gameUrl, sessionId, provider, gameId }
  async getLaunchUrl({ gameId, playerId, playerToken, currency = 'USD', lang = 'en', returnUrl = '/' }) {
    const params = {
      api_key:      this.apiKey,
      game_id:      gameId,
      player_id:    playerId,
      token:        playerToken,
      currency,
      language:     lang,
      return_url:   returnUrl,
      callback_url: this.callbackUrl,
      timestamp:    Math.floor(Date.now() / 1000),
    };
    params.hash = this.sign(params);

    const res = await fetch(`${this.apiUrl}/game/launch`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(params),
    });

    if (!res.ok)
      throw new Error(`GitSlotPark launch API HTTP error: ${res.status}`);

    const data = await res.json();

    if (data.status !== 0 && data.status !== 'ok' && data.status !== '0')
      throw new Error(`GitSlotPark error [${data.status}]: ${data.msg || 'Unknown error'}`);

    return {
      gameUrl:   data.url || data.game_url || data.launch_url,
      sessionId: playerToken,
      provider:  this.name,
      gameId,
    };
  }

  // Fetch the full game list from GitSlotPark
  async getGames() {
    const params = {
      api_key:   this.apiKey,
      timestamp: Math.floor(Date.now() / 1000),
    };
    params.hash = this.sign(params);

    const res = await fetch(`${this.apiUrl}/games/list`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(params),
    });

    if (!res.ok)
      throw new Error(`GitSlotPark games list HTTP error: ${res.status}`);

    const data = await res.json();
    return { games: data.games || [] };
  }
}

module.exports = GitSlotPark;
