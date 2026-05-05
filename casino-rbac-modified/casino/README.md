# 777Casino Platform

## Structure
```
casino/
├── index.html          ← Casino frontend (players)
├── admin/
│   └── index.html      ← Admin panel
├── css/
│   ├── main.css        ← Casino frontend styles
│   └── admin.css       ← Admin panel styles
└── js/
    ├── data.js         ← Shared data (slots, live, sports, users...)
    ├── casino.js       ← Casino frontend logic
    └── admin.js        ← Admin panel logic
```

## Pages

### Casino Frontend (index.html)
- Home — hero, hot slots, live tables, top matches
- Casino — all slots with category filters (Pragmatic, Amatic, NetEnt...)
- Live Casino — Evolution & Pragmatic Live tables
- Sportsbook — Football, Basketball, Tennis with odds
- Promotions — Welcome bonus, free spins, cashback...
- Login / Register modals

### Admin Panel (admin/index.html)
**Roles supported:**
- Owner — full access to all pages
- Super Agent — dashboard, users, agents, transactions, reports, bonuses
- Agent — dashboard, users, transactions
- Cashier — dashboard, transactions

**Pages:**
- Dashboard — revenue charts, stats, recent transactions
- Users — manage players, add/ban/search/filter
- Agents — Super Agent, Agent, Cashier network
- Transactions — deposits/withdrawals with approve/reject
- Reports — GGR by provider, RTP stats
- Games & Providers — Pragmatic, Evolution, Amatic, Novomatic...
- Bonuses — welcome, free spins, cashback management
- Settings — platform config, limits, KYC

## Providers Integrated
- Pragmatic Play (Slots + Live)
- Evolution Gaming (Live Casino)
- Amatic (Slots)
- Novomatic (Slots)
- NetEnt (Slots)
- Microgaming (Slots + Jackpots)

## How to run
Simply open `index.html` or `admin/index.html` in your browser — no server needed.

## Next steps (backend integration)
- Connect to real API for game launch URLs (providers use iFrame/SDK)
- Add real authentication (JWT tokens, session management)
- Connect payment gateway (Stripe, crypto, bank transfer)
- Add real-time data via WebSockets for live stats
- Implement KYC verification flow
