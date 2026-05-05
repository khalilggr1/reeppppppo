# 777Casino — RBAC Backend

## Quick Start

```bash
cd casino-backend
npm install
npm run dev
# → http://localhost:5000
# → http://localhost:5000/admin
```

---

## Authentication — Username + Password ONLY

> **Email has been completely removed from the system.**

### Login
```
POST /api/auth/login
{ "username": "owner", "password": "Admin1234!" }
```

### Register (players only)
```
POST /api/auth/register
{ "username": "mynewname", "password": "mypassword" }
```

---

## Default Accounts

| Username | Password | Role |
|---|---|---|
| `owner` | `Admin1234!` | Owner |
| `super_ali` | `Agent1234!` | Super Agent |
| `agent_sara` | `Agent1234!` | Agent |
| `cashier_nadia` | `Cash1234!` | Cashier |
| `player_karim` | `Player123!` | Player |

---

## Role Hierarchy & Permissions

```
Owner (balance: $1,000,000)
  └── Super Agent
        └── Agent
              └── Cashier
                    └── Player
```

### Who can create whom

| Role | Can Create |
|---|---|
| Owner | Super Agent only |
| Super Agent | Agent only |
| Agent | Cashier only |
| Cashier | Player only |
| Player | Nobody |

### Who can see whom

| Role | Sees |
|---|---|
| Owner | All users in the system |
| Super Agent | Their agents, cashiers, players |
| Agent | Their cashiers, players |
| Cashier | Their players only |
| Player | Only themselves |

### Balance rules

- Balance flows **top → down only**
- No user can give more than their own balance
- Only direct parent/child transfers allowed
- **`db.transfer()`** is the ONLY way to move balance — nowhere else

---

## API Reference

### Auth
```
POST /api/auth/login              { username, password }
POST /api/auth/register           { username, password }
GET  /api/auth/me                 → live balance from DB
POST /api/auth/change-password    { current_password, new_password }
POST /api/auth/set-password       { user_id, new_password }  ← admin sets sub's password
```

### Users (RBAC filtered)
```
GET    /api/users                 → users visible to my role
GET    /api/users/:id
POST   /api/users                 { username, password, role }
PATCH  /api/users/:id             { status?, username? }
PATCH  /api/users/:id/suspend     → toggle active/suspended
DELETE /api/users/:id             → owner only
```

### Credits (balance management)
```
GET  /api/credits/balance         → my balance + direct children
GET  /api/credits/subordinates    → my direct children
POST /api/credits/deposit         { to_user_id, amount, note? }
POST /api/credits/withdraw        { from_user_id, amount, note? }
GET  /api/credits/history         → my credit transactions
```

### Dashboard
```
GET /api/dashboard                → role-aware stats + visible users
```

### Transactions
```
GET /api/transactions             → all txns visible to my role
GET /api/transactions/history     → my personal history
GET /api/transactions/:id
```

### Agents
```
GET    /api/agents                → my direct children
POST   /api/agents                { username, password, role }
PATCH  /api/agents/:id
DELETE /api/agents/:id            → owner only
```

### Games Catalog (public)
```
GET /api/games/catalog                    → all games (paginated)
GET /api/games/catalog?vendor=pragmatic   → filter by provider
GET /api/games/catalog?type=slots         → filter by type
GET /api/games/catalog?search=bonanza     → search
GET /api/games/catalog?fun_mode=true      → demo games only
GET /api/games/catalog/providers          → all providers + counts
GET /api/games/catalog/:game_id           → single game
```

### Launch
```
POST /api/launch        { game_id }       → real money (auth required)
POST /api/launch/demo   { game_id }       → demo mode (no auth)
```

---

## Files Changed

### Backend (casino-backend/)
| File | Change |
|---|---|
| `database/db.js` | Full rewrite — no email, `parentId` hierarchy, `db.transfer()` as single balance source |
| `middleware/auth.js` | Updated to use `db.findById()`, added `authorizeForTarget()` |
| `routes/auth.js` | Username-only login/register, added `set-password` endpoint |
| `routes/users.js` | RBAC visibility, hierarchy creation rules, no email |
| `routes/agents.js` | Unified agent management, no email |
| `routes/credits.js` | Direct-child-only transfers, players blocked |
| `routes/dashboard.js` | Role-aware stats, each role sees own hierarchy only |
| `routes/transactions.js` | Filtered by visible user IDs per role |
| `.env` | Removed email config, kept username/password note |

### Frontend (casino/)
| File | Change |
|---|---|
| `js/api.js` | `API.login(username, pass)` — sends `username` not `email` |
| `js/casino-frontend.js` | Login form reads `#login-username` not `#login-email` |
| `index.html` | Login input changed from `type="email"` to `type="text"` |
| `admin/index.html` | Removed all email fields from modals and table columns |
| `admin/credits.html` | Removed email from subordinate display |
| `admin/player.html` | Removed email field, fixed `agent_id → parentId`, set-password |
| `admin/kyc.html` | Removed email column |
| `profile.html` | Email field → username (readonly) |

---

## Test Results

```
✅ Passed: 24   ❌ Failed: 0   📊 Total: 24
```

Categories: DB Structure, Creation Rules, Visibility, Hierarchy, Transfer, Users, Transactions
