// ===== Routes: /api/games =====
// ─────────────────────────────────────────────────────────────
// WHAT CHANGED vs the original file:
//
//   1. Added: loadCatalog()  — reads data/games.json once at startup
//                              and builds a normalized array (id, name,
//                              provider, image) + a vendor→display-name map.
//
//   2. Added: GET /api/games/catalog
//                              Returns games from games.json with filtering
//                              by provider, type, fun_mode, search, and
//                              pagination (page + limit).
//
//   3. Added: GET /api/games/catalog/providers
//                              Returns the list of unique providers from
//                              games.json with their game counts.
//
//   4. Added: GET /api/games/catalog/search?q=...
//                              Full-text title search across all 13,669 games.
//
//   5. Added: GET /api/games/catalog/:game_id
//                              Returns one game by its game_id.
//
//   UNCHANGED: All original routes kept exactly as they were:
//     GET    /api/games                (uses db.games — in-memory list)
//     GET    /api/games/providers      (uses db.providers)
//     POST   /api/games               (owner only, adds to db.games)
//     PATCH  /api/games/:id           (owner only, edits db.games)
//     DELETE /api/games/:id           (owner only, removes from db.games)
//
// ─────────────────────────────────────────────────────────────
'use strict';

const router    = require('express').Router();
const path      = require('path');
const fs        = require('fs');
const { randomUUID: uuidv4 } = require('crypto');
const db        = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

// ─────────────────────────────────────────────────────────────
// SECTION A — games.json catalog (NEW)
// ─────────────────────────────────────────────────────────────

// Path: casino-backend/data/games.json  (you placed it there)
const GAMES_JSON_PATH = process.env.GAMES_JSON_PATH
  || path.join(__dirname, '../data/games.json');

// In-memory cache — loaded once when server starts
let _catalog      = null;   // normalized array of all games
let _providerMap  = null;   // { vendorKey → displayName }

/**
 * Load and normalize games.json.
 * Called lazily on first request so server still boots if file is missing.
 *
 * Normalized shape per game:
 *   {
 *     id       : string   — game_id from JSON  (e.g. "1", "42")
 *     name     : string   — title
 *     provider : string   — vendor_groups[0] or vendor  (display name)
 *     vendor   : string   — raw vendor key (e.g. "pragmatic", "iconix")
 *     type     : string   — "slots", "roulette", "crashgame" …
 *     image    : string   — 300×300 thumbnail URL (null if missing)
 *     image_lg : string   — 440×590 thumbnail URL (null if missing)
 *     rtp      : number|null
 *     volatility : string|null
 *     fun_mode : boolean  — true = demo available
 *     enabled  : boolean
 *     tags     : string[]
 *   }
 */
function loadCatalog() {
  if (_catalog) return _catalog;          // already loaded

  try {
    const raw  = fs.readFileSync(GAMES_JSON_PATH, 'utf8');
    const data = JSON.parse(raw);
    const games = data.games || [];

    // Build provider display-name map while normalizing
    _providerMap = {};

    _catalog = games.map(g => {
      const thumbs  = g.details?.thumbnails || {};
      const vendor  = g.vendor || '';
      const display = g.vendor_groups?.[0] || vendor;

      // Register in provider map
      if (vendor && !_providerMap[vendor]) {
        _providerMap[vendor] = display;
      }

      return {
        id:          g.game_id,           // the aggregator's game_id string
        name:        g.title,
        provider:    display,             // e.g. "Pragmatic Play Slots"
        vendor:      vendor,              // e.g. "pragmatic"
        type:        g.type,             // "slots", "roulette", …
        image:       thumbs['300x300']   || null,
        image_lg:    thumbs['440x590']   || null,
        image_gif:   thumbs['300x300-gif'] || null,
        rtp:         g.details?.rtp      ?? null,
        volatility:  g.details?.volatility ?? null,
        fun_mode:    !!g.fun_mode,
        enabled:     !!g.enabled,
        tags:        g.details?.tags     || [],
        platform:    g.platform          || 'desktop-and-mobile',
      };
    });

    console.log(`[games.js] Catalog loaded: ${_catalog.length} games, ${Object.keys(_providerMap).length} providers`);
  } catch (err) {
    console.error('[games.js] Cannot load games.json:', err.message);
    _catalog     = [];
    _providerMap = {};
  }

  return _catalog;
}

// ── GET /api/games/catalog ─────────────────────────────────────
// Main endpoint — returns games.json data with filtering & pagination.
//
// Query parameters (all optional):
//   provider  — filter by vendor key     e.g. ?provider=pragmatic
//   type      — filter by game type      e.g. ?type=slots
//   search    — title substring search   e.g. ?search=bonanza
//   fun_mode  — "true" → demo games only
//   page      — page number (default 1)
//   limit     — items per page (default 40, max 200)
//
// Response:
//   { games: [...], total, page, pages, limit }
router.get('/catalog', (req, res) => {
  const {
    provider,
    type,
    search,
    fun_mode,
    page  = 1,
    limit = 40,
  } = req.query;

  let list = loadCatalog().filter(g => g.enabled);

  // Filter by vendor key (case-insensitive)
  if (provider) {
    const p = provider.toLowerCase();
    list = list.filter(g =>
      g.vendor.toLowerCase() === p ||
      g.provider.toLowerCase().includes(p)
    );
  }

  // Filter by game type
  if (type && type !== 'all') {
    list = list.filter(g => g.type === type);
  }

  // Full-text search on title
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(g => g.name.toLowerCase().includes(q));
  }

  // Demo-only filter
  if (fun_mode === 'true') {
    list = list.filter(g => g.fun_mode);
  }

  // Pagination
  const lim   = Math.min(parseInt(limit) || 40, 200);
  const pg    = Math.max(parseInt(page)  || 1, 1);
  const total = list.length;
  const pages = Math.ceil(total / lim) || 1;
  const start = (pg - 1) * lim;

  res.json({
    games: list.slice(start, start + lim),
    total,
    page:  pg,
    pages,
    limit: lim,
  });
});

// ── GET /api/games/catalog/providers ──────────────────────────
// Returns all unique providers from games.json with game counts.
//
// Response:
//   { providers: [{ id, name, game_count, types }], total }
router.get('/catalog/providers', (req, res) => {
  const games = loadCatalog().filter(g => g.enabled);
  const map   = {};

  games.forEach(g => {
    if (!map[g.vendor]) {
      map[g.vendor] = { id: g.vendor, name: g.provider, game_count: 0, types: new Set() };
    }
    map[g.vendor].game_count++;
    map[g.vendor].types.add(g.type);
  });

  const providers = Object.values(map)
    .map(p => ({ ...p, types: [...p.types] }))
    .sort((a, b) => b.game_count - a.game_count);

  res.json({ providers, total: providers.length });
});

// ── GET /api/games/catalog/search ─────────────────────────────
// Quick title search — returns up to `limit` results.
//
// Query: ?q=bonanza&limit=20
router.get('/catalog/search', (req, res) => {
  const { q = '', limit = 20 } = req.query;
  if (!q || q.length < 2) return res.json({ games: [], total: 0, query: q });

  const results = loadCatalog()
    .filter(g => g.enabled && g.name.toLowerCase().includes(q.toLowerCase()))
    .slice(0, Math.min(parseInt(limit) || 20, 100));

  res.json({ games: results, total: results.length, query: q });
});

// ── GET /api/games/catalog/:game_id ───────────────────────────
// Returns a single game by its game_id.
router.get('/catalog/:game_id', (req, res) => {
  const game = loadCatalog().find(g => String(g.id) === String(req.params.game_id));
  if (!game) return res.status(404).json({ error: `Game ${req.params.game_id} not found` });
  res.json({ game });
});


// ─────────────────────────────────────────────────────────────
// SECTION B — Original routes (UNCHANGED)
// ─────────────────────────────────────────────────────────────

router.use(authenticate);

// ── GET /api/games ───────────────────────────────────────────
// Unchanged — reads from db.games (small in-memory list)
router.get('/', (req, res) => {
  const { category, provider, status = 'active' } = req.query;
  let list = db.games;
  if (category) list = list.filter(g => g.category === category);
  if (provider) list = list.filter(g => g.provider.toLowerCase().includes(provider.toLowerCase()));
  if (status)   list = list.filter(g => g.status === status);
  res.json({ games: list, total: list.length });
});

// ── GET /api/games/providers ──────────────────────────────────
// Unchanged — reads from db.providers
router.get('/providers', (req, res) => {
  res.json({ providers: db.providers, total: db.providers.length });
});

// ── POST /api/games ───────────────────────────────────────────
// Unchanged — adds to db.games (owner only)
router.post('/', authorize('owner'), (req, res) => {
  const { name, provider, category, rtp } = req.body;
  if (!name || !provider || !category)
    return res.status(400).json({ error: 'name, provider, category required' });
  const game = { id: uuidv4(), name, provider, category, rtp: parseFloat(rtp) || 96, status: 'active', created_at: new Date().toISOString() };
  db.games.push(game);
  res.status(201).json({ game, message: 'Game added' });
});

// ── PATCH /api/games/:id ──────────────────────────────────────
// Unchanged — edits db.games (owner only)
router.patch('/:id', authorize('owner'), (req, res) => {
  const game = db.games.find(g => g.id === req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found' });
  ['name','provider','category','rtp','status'].forEach(f => {
    if (req.body[f] !== undefined) game[f] = req.body[f];
  });
  res.json({ game, message: 'Game updated' });
});

// ── DELETE /api/games/:id ─────────────────────────────────────
// Unchanged — removes from db.games (owner only)
router.delete('/:id', authorize('owner'), (req, res) => {
  const idx = db.games.findIndex(g => g.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Game not found' });
  db.games.splice(idx, 1);
  res.json({ message: 'Game removed' });
});

module.exports = router;
