// ===== 777Casino — Provider Manager =====
// Manages all game providers: Pragmatic Play, Evolution, Amatic, GitSlotPark
'use strict';

const crypto      = require('crypto');
const GitSlotPark = require('./GitSlotPark');

// ── Base Provider (for demo/legacy providers) ─────────────────
class BaseProvider {
  constructor(name, apiKey, apiSecret, apiUrl) {
    this.name      = name;
    this.apiKey    = apiKey;
    this.apiSecret = apiSecret;
    this.apiUrl    = apiUrl;
  }
  sign(params) {
    const str = Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&') + this.apiSecret;
    return crypto.createHash('md5').update(str).digest('hex');
  }
  async request(endpoint, params = {}) {
    const url  = `${this.apiUrl}${endpoint}`;
    const body = new URLSearchParams(params).toString();
    const result = await fetch(url, {
      method:  'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    return result.json();
  }
}

// ── Pragmatic Play ────────────────────────────────────────────
class PragmaticPlay extends BaseProvider {
  constructor() {
    super(
      'Pragmatic Play',
      process.env.PRAGMATIC_API_KEY    || 'demo_key',
      process.env.PRAGMATIC_API_SECRET || 'demo_secret',
      process.env.PRAGMATIC_API_URL    || 'https://api.pragmaticplaylive.net'
    );
  }
  async getLaunchUrl({ gameId, playerId, playerToken, currency = 'USD', lang = 'en', returnUrl = '/' }) {
    return {
      gameUrl:   `https://demogamesfree.pragmaticplay.net/gs2c/openGame.do?gameSymbol=${gameId}&lang=${lang}&curr=${currency}`,
      sessionId: `PP_${Date.now()}_${playerId}`,
      provider:  'Pragmatic Play',
      gameId,
    };
  }
  async getGames() {
    return { games: [
      { id: 'vs20fruitsw',   name: 'Sweet Bonanza',    category: 'slots', rtp: 96.5 },
      { id: 'vs20olympgate', name: 'Gates of Olympus', category: 'slots', rtp: 96.5 },
      { id: 'vs10bbbonanza', name: 'Big Bass Bonanza', category: 'slots', rtp: 96.7 },
      { id: 'vs25wolfgold',  name: 'Wolf Gold',        category: 'slots', rtp: 96.0 },
      { id: 'vswayslions',   name: 'Lions Megaways',   category: 'slots', rtp: 96.5 },
    ]};
  }
}

// ── Evolution Gaming ──────────────────────────────────────────
class EvolutionGaming extends BaseProvider {
  constructor() {
    super(
      'Evolution Gaming',
      process.env.EVOLUTION_API_KEY || 'demo_key',
      process.env.EVOLUTION_SECRET  || 'demo_secret',
      process.env.EVOLUTION_API_URL || 'https://eu.lobby.evo-games.com'
    );
  }
  async getLaunchUrl({ gameId, playerId, currency = 'USD', lang = 'en' }) {
    const uuid = `EVO_${Date.now()}_${playerId}`;
    return {
      gameUrl:   `https://www.evolution.com/demo?game=${gameId}&lang=${lang}&currency=${currency}&sessionId=${uuid}`,
      sessionId: uuid,
      provider:  'Evolution Gaming',
      gameId,
    };
  }
  async getGames() {
    return { games: [
      { id: 'lightning_roulette', name: 'Lightning Roulette', category: 'live', rtp: 97.3 },
      { id: 'crazy_time',         name: 'Crazy Time',         category: 'live', rtp: 96.1 },
      { id: 'blackjack_vip_a',   name: 'Blackjack VIP A',   category: 'live', rtp: 99.5 },
      { id: 'baccarat_speed',    name: 'Speed Baccarat',     category: 'live', rtp: 98.9 },
      { id: 'mega_ball',         name: 'Mega Ball',           category: 'live', rtp: 95.4 },
    ]};
  }
}

// ── Amatic ────────────────────────────────────────────────────
class Amatic extends BaseProvider {
  constructor() {
    super(
      'Amatic',
      process.env.AMATIC_API_KEY || 'demo_key',
      process.env.AMATIC_SECRET  || 'demo_secret',
      process.env.AMATIC_API_URL || 'https://api.amatic.com'
    );
  }
  async getLaunchUrl({ gameId, playerId, currency = 'USD', lang = 'en' }) {
    return {
      gameUrl:   `https://games.amatic.com/play/${gameId}?lang=${lang}&currency=${currency}&player=${playerId}`,
      sessionId: `AM_${Date.now()}_${playerId}`,
      provider:  'Amatic',
      gameId,
    };
  }
  async getGames() {
    return { games: [
      { id: 'wild_blood',    name: 'Wild Blood',    category: 'slots', rtp: 95.5 },
      { id: 'hot_fruits_40', name: 'Hot Fruits 40', category: 'slots', rtp: 95.2 },
      { id: 'lucky_lady',    name: 'Lucky Lady',    category: 'slots', rtp: 95.1 },
      { id: 'book_of_aztec', name: 'Book of Aztec', category: 'slots', rtp: 95.8 },
    ]};
  }
}

// ── Provider Manager ──────────────────────────────────────────
class ProviderManager {
  constructor() {
    this.providers = {
      pragmatic:   new PragmaticPlay(),
      evolution:   new EvolutionGaming(),
      amatic:      new Amatic(),
      gitslotpark: new GitSlotPark(),
    };
  }

  getProvider(name) {
    const key = name.toLowerCase()
      .replace(/\s+/g, '_')
      .replace('gaming', '')
      .trim()
      .replace(/_$/, '');

    const map = {
      pragmatic_play:   'pragmatic',
      pragmatic:        'pragmatic',
      evolution:        'evolution',
      evolution_gaming: 'evolution',
      amatic:           'amatic',
      gitslotpark:      'gitslotpark',
      gsp:              'gitslotpark',
      git_slot_park:    'gitslotpark',
    };
    return this.providers[map[key]] || null;
  }

  async launchGame({ providerName, gameId, playerId, playerToken, currency, lang, returnUrl }) {
    const provider = this.getProvider(providerName);
    if (!provider) throw new Error(`Provider "${providerName}" not configured`);

    // GitSlotPark: generate a fresh session token (used for seamless wallet callbacks)
    const isGSP = ['gitslotpark', 'gsp'].includes(providerName.toLowerCase());
    if (isGSP) {
      playerToken = provider.createPlayerToken(playerId);
    }

    return provider.getLaunchUrl({ gameId, playerId, playerToken, currency, lang, returnUrl });
  }

  async getAllGames() {
    const results = await Promise.allSettled(
      Object.entries(this.providers).map(async ([key, p]) => {
        const { games } = await p.getGames();
        return games.map(g => ({ ...g, provider: p.name, provider_key: key }));
      })
    );
    return results.flatMap(r => r.status === 'fulfilled' ? r.value : []);
  }
}

module.exports = new ProviderManager();
