# 🎰 777Casino Platform — Full Stack

## Project Structure
```
777casino/
├── casino/                  ← Frontend (HTML/CSS/JS)
│   ├── index.html           ← Player casino page
│   ├── admin/index.html     ← Admin panel
│   ├── css/
│   │   ├── main.css
│   │   └── admin.css
│   └── js/
│       ├── data.js
│       ├── casino.js
│       └── admin.js
│
└── casino-backend/          ← Backend (Node.js + Express)
    ├── server.js            ← Entry point
    ├── .env                 ← Config
    ├── package.json
    ├── database/
    │   └── db.js            ← In-memory DB (replace with MySQL/Postgres)
    ├── middleware/
    │   └── auth.js          ← JWT + role guard
    └── routes/
        ├── auth.js
        ├── users.js
        ├── agents.js
        ├── transactions.js
        ├── games.js
        ├── bonuses.js
        ├── reports.js
        ├── dashboard.js
        └── settings.js
```

---

## Quick Start

```bash
# 1. Go to backend folder
cd casino-backend

# 2. Install dependencies
npm install

# 3. Start server
npm run dev       # development (with auto-reload)
npm start         # production

# Server runs on http://localhost:5000
```

---

## Default Login Accounts

| Role        | Email                  | Password     |
|-------------|------------------------|--------------|
| Owner       | owner@casino.com       | Admin1234!   |
| Super Agent | ali@casino.com         | Agent1234!   |
| Agent       | sara@casino.com        | Agent1234!   |
| Cashier     | nadia@casino.com       | Cash1234!    |
| Player      | karim@mail.com         | Player123!   |

---

## API Reference

### Authentication
| Method | Endpoint                    | Auth | Description             |
|--------|-----------------------------|------|-------------------------|
| POST   | /api/auth/login             | ❌   | Login, returns JWT token |
| POST   | /api/auth/register          | ❌   | Register new player     |
| GET    | /api/auth/me                | ✅   | Get current user        |
| POST   | /api/auth/logout            | ✅   | Logout                  |
| POST   | /api/auth/change-password   | ✅   | Change password         |

### Users (Players)
| Method | Endpoint                    | Roles                        | Description        |
|--------|-----------------------------|------------------------------|--------------------|
| GET    | /api/users                  | owner, super_agent, agent    | List players       |
| GET    | /api/users/:id              | owner, super_agent, agent    | Get player         |
| POST   | /api/users                  | owner, super_agent, agent    | Create player      |
| PATCH  | /api/users/:id              | owner, super_agent, agent    | Update player      |
| PATCH  | /api/users/:id/suspend      | owner, super_agent, agent    | Toggle suspend     |
| PATCH  | /api/users/:id/balance      | owner, super_agent, cashier  | Credit/debit       |
| DELETE | /api/users/:id              | owner                        | Delete player      |

### Agents
| Method | Endpoint                    | Roles                  | Description           |
|--------|-----------------------------|------------------------|-----------------------|
| GET    | /api/agents                 | owner, super_agent     | List agents           |
| GET    | /api/agents/:id             | owner, super_agent     | Get agent             |
| POST   | /api/agents                 | owner, super_agent     | Create agent          |
| PATCH  | /api/agents/:id             | owner, super_agent     | Update agent          |
| PATCH  | /api/agents/:id/credits     | owner, super_agent     | Manage credits        |
| DELETE | /api/agents/:id             | owner                  | Delete agent          |

### Transactions
| Method | Endpoint                         | Roles                           | Description         |
|--------|----------------------------------|---------------------------------|---------------------|
| GET    | /api/transactions                | owner, super_agent, agent, cashier | List all        |
| GET    | /api/transactions/:id            | owner, super_agent, agent, cashier | Get one         |
| POST   | /api/transactions/deposit        | any logged-in user              | Make deposit        |
| POST   | /api/transactions/withdraw       | any logged-in user              | Request withdrawal  |
| PATCH  | /api/transactions/:id/approve    | owner, super_agent, cashier     | Approve pending     |
| PATCH  | /api/transactions/:id/reject     | owner, super_agent, cashier     | Reject + refund     |

### Games & Providers
| Method | Endpoint                    | Roles   | Description        |
|--------|-----------------------------|---------|--------------------|
| GET    | /api/games                  | any     | List games         |
| GET    | /api/games/providers        | any     | List providers     |
| POST   | /api/games                  | owner   | Add game           |
| PATCH  | /api/games/:id              | owner   | Update game        |
| DELETE | /api/games/:id              | owner   | Remove game        |

### Bonuses
| Method | Endpoint                    | Roles                  | Description        |
|--------|-----------------------------|------------------------|--------------------|
| GET    | /api/bonuses                | any                    | List bonuses       |
| POST   | /api/bonuses                | owner, super_agent     | Create bonus       |
| PATCH  | /api/bonuses/:id            | owner, super_agent     | Update bonus       |
| POST   | /api/bonuses/:id/claim      | any logged-in user     | Claim bonus        |
| DELETE | /api/bonuses/:id            | owner                  | Delete bonus       |

### Reports
| Method | Endpoint                    | Roles                  | Description        |
|--------|-----------------------------|------------------------|--------------------|
| GET    | /api/reports/summary        | owner, super_agent     | Platform summary   |
| GET    | /api/reports/providers      | owner, super_agent     | Revenue by prov.   |
| GET    | /api/reports/revenue-by-day | owner, super_agent     | Daily revenue      |

### Dashboard
| Method | Endpoint                    | Roles   | Description               |
|--------|-----------------------------|---------|---------------------------|
| GET    | /api/dashboard              | any     | Role-aware dashboard data |

### Settings
| Method | Endpoint                    | Roles   | Description        |
|--------|-----------------------------|---------|----------------------|
| GET    | /api/settings               | owner   | Get settings         |
| PATCH  | /api/settings               | owner   | Update settings      |

---

## Example API Call (JavaScript)

```javascript
// Login
const res = await fetch('http://localhost:5000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'owner@casino.com', password: 'Admin1234!' })
});
const { token, user } = await res.json();

// Use token for protected routes
const dashboard = await fetch('http://localhost:5000/api/dashboard', {
  headers: { 'Authorization': `Bearer ${token}` }
});
```

---

## Production Upgrade Path

1. **Database**: Replace `database/db.js` with MySQL/PostgreSQL using `sequelize` or `prisma`
2. **Auth**: Add refresh tokens + token blacklist (Redis)
3. **Payments**: Integrate Stripe, crypto gateway, or local payment provider
4. **Providers**: Use real provider SDKs (Pragmatic, Evolution) with their iFrame/API
5. **WebSockets**: Add `socket.io` for live stats, live bet feed
6. **KYC**: Integrate Sumsub or Onfido for identity verification
7. **Deployment**: Docker + Nginx + PM2 on VPS or cloud (AWS, Hetzner, DigitalOcean)
