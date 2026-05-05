-- =====================================================
-- 777Casino — MySQL Schema
-- Run: mysql -u root -p casino_db < init.sql
-- =====================================================

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- ── USERS ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            CHAR(36)      NOT NULL PRIMARY KEY,
  username      VARCHAR(50)   NOT NULL UNIQUE,
  email         VARCHAR(100)  NOT NULL UNIQUE,
  password_hash VARCHAR(255)  NOT NULL,
  role          ENUM('owner','super_agent','agent','cashier','user') NOT NULL DEFAULT 'user',
  status        ENUM('active','suspended','kyc_pending','banned')    NOT NULL DEFAULT 'kyc_pending',
  balance       DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  currency      CHAR(3)       NOT NULL DEFAULT 'USD',
  agent_id      CHAR(36)      NULL,
  first_name    VARCHAR(50)   NULL,
  last_name     VARCHAR(50)   NULL,
  phone         VARCHAR(20)   NULL,
  country       VARCHAR(50)   NULL,
  kyc_verified  TINYINT(1)    NOT NULL DEFAULT 0,
  last_login    DATETIME      NULL,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (agent_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_users_email    ON users(email);
CREATE INDEX idx_users_role     ON users(role);
CREATE INDEX idx_users_status   ON users(status);
CREATE INDEX idx_users_agent_id ON users(agent_id);

-- ── AGENTS ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS agents (
  id          CHAR(36)     NOT NULL PRIMARY KEY,
  user_id     CHAR(36)     NOT NULL UNIQUE,
  role        ENUM('super_agent','agent','cashier') NOT NULL,
  commission  DECIMAL(5,2) NOT NULL DEFAULT 3.00,
  total_revenue DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  player_count  INT          NOT NULL DEFAULT 0,
  parent_id   CHAR(36)     NULL,
  status      ENUM('active','pending','suspended') NOT NULL DEFAULT 'active',
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)   REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (parent_id) REFERENCES agents(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── TRANSACTIONS ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
  id          CHAR(36)      NOT NULL PRIMARY KEY,
  player_id   CHAR(36)      NOT NULL,
  type        ENUM('deposit','withdrawal','bonus','bet','win','refund') NOT NULL,
  amount      DECIMAL(15,2) NOT NULL,
  balance_before DECIMAL(15,2) NOT NULL DEFAULT 0,
  balance_after  DECIMAL(15,2) NOT NULL DEFAULT 0,
  method      ENUM('card','bank','crypto','internal') NOT NULL DEFAULT 'card',
  status      ENUM('pending','completed','rejected','cancelled') NOT NULL DEFAULT 'pending',
  reference   VARCHAR(100)  NULL,
  note        TEXT          NULL,
  approved_by CHAR(36)      NULL,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (player_id)   REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_txn_player    ON transactions(player_id);
CREATE INDEX idx_txn_status    ON transactions(status);
CREATE INDEX idx_txn_type      ON transactions(type);
CREATE INDEX idx_txn_created   ON transactions(created_at);

-- ── PROVIDERS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS providers (
  id            CHAR(36)     NOT NULL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL UNIQUE,
  category      VARCHAR(50)  NOT NULL,
  api_key       VARCHAR(255) NULL,
  api_secret    VARCHAR(255) NULL,
  api_url       VARCHAR(255) NULL,
  api_version   VARCHAR(10)  NULL,
  games_count   INT          NOT NULL DEFAULT 0,
  status        ENUM('active','pending','disabled') NOT NULL DEFAULT 'pending',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── GAMES ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS games (
  id           CHAR(36)     NOT NULL PRIMARY KEY,
  provider_id  CHAR(36)     NOT NULL,
  name         VARCHAR(100) NOT NULL,
  slug         VARCHAR(100) NOT NULL UNIQUE,
  category     ENUM('slots','live','sports','crash','poker') NOT NULL,
  rtp          DECIMAL(5,2) NOT NULL DEFAULT 96.00,
  min_bet      DECIMAL(10,2) NOT NULL DEFAULT 0.10,
  max_bet      DECIMAL(10,2) NOT NULL DEFAULT 5000.00,
  thumbnail    VARCHAR(255)  NULL,
  launch_url   VARCHAR(255)  NULL,
  is_featured  TINYINT(1)    NOT NULL DEFAULT 0,
  status       ENUM('active','disabled') NOT NULL DEFAULT 'active',
  created_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_games_category    ON games(category);
CREATE INDEX idx_games_provider    ON games(provider_id);
CREATE INDEX idx_games_status      ON games(status);
CREATE INDEX idx_games_is_featured ON games(is_featured);

-- ── GAME SESSIONS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS game_sessions (
  id          CHAR(36)      NOT NULL PRIMARY KEY,
  player_id   CHAR(36)      NOT NULL,
  game_id     CHAR(36)      NOT NULL,
  session_token VARCHAR(255) NOT NULL UNIQUE,
  total_bet   DECIMAL(15,2) NOT NULL DEFAULT 0,
  total_win   DECIMAL(15,2) NOT NULL DEFAULT 0,
  rounds      INT           NOT NULL DEFAULT 0,
  started_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at    DATETIME      NULL,
  FOREIGN KEY (player_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (game_id)   REFERENCES games(id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── BETS ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS bets (
  id          CHAR(36)      NOT NULL PRIMARY KEY,
  session_id  CHAR(36)      NOT NULL,
  player_id   CHAR(36)      NOT NULL,
  game_id     CHAR(36)      NOT NULL,
  bet_amount  DECIMAL(15,2) NOT NULL,
  win_amount  DECIMAL(15,2) NOT NULL DEFAULT 0,
  result      ENUM('win','loss','push') NOT NULL,
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES game_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (player_id)  REFERENCES users(id)          ON DELETE CASCADE,
  FOREIGN KEY (game_id)    REFERENCES games(id)           ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_bets_player  ON bets(player_id);
CREATE INDEX idx_bets_game    ON bets(game_id);
CREATE INDEX idx_bets_created ON bets(created_at);

-- ── BONUSES ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS bonuses (
  id          CHAR(36)      NOT NULL PRIMARY KEY,
  name        VARCHAR(100)  NOT NULL,
  type        ENUM('deposit_match','free_spins','cashback','no_deposit','reload') NOT NULL,
  value       VARCHAR(50)   NOT NULL,
  max_amount  DECIMAL(10,2) NULL,
  min_deposit DECIMAL(10,2) NULL DEFAULT 10,
  wagering    INT           NOT NULL DEFAULT 30,
  valid_days  INT           NOT NULL DEFAULT 7,
  claims      INT           NOT NULL DEFAULT 0,
  max_claims  INT           NULL,
  status      ENUM('active','paused','expired') NOT NULL DEFAULT 'active',
  created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at  DATETIME      NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── USER BONUSES (claimed) ────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_bonuses (
  id          CHAR(36)      NOT NULL PRIMARY KEY,
  user_id     CHAR(36)      NOT NULL,
  bonus_id    CHAR(36)      NOT NULL,
  amount      DECIMAL(10,2) NOT NULL DEFAULT 0,
  wagered     DECIMAL(10,2) NOT NULL DEFAULT 0,
  status      ENUM('active','completed','expired','cancelled') NOT NULL DEFAULT 'active',
  claimed_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at  DATETIME      NULL,
  FOREIGN KEY (user_id)  REFERENCES users(id)   ON DELETE CASCADE,
  FOREIGN KEY (bonus_id) REFERENCES bonuses(id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── KYC DOCUMENTS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS kyc_documents (
  id           CHAR(36)    NOT NULL PRIMARY KEY,
  user_id      CHAR(36)    NOT NULL,
  type         ENUM('passport','id_card','driver_license','utility_bill','bank_statement') NOT NULL,
  file_path    VARCHAR(255) NOT NULL,
  status       ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  reviewed_by  CHAR(36)    NULL,
  note         TEXT        NULL,
  submitted_at DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at  DATETIME    NULL,
  FOREIGN KEY (user_id)     REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── SETTINGS ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS settings (
  `key`       VARCHAR(100) NOT NULL PRIMARY KEY,
  `value`     TEXT         NOT NULL,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── AUDIT LOGS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
  id          CHAR(36)     NOT NULL PRIMARY KEY,
  user_id     CHAR(36)     NULL,
  action      VARCHAR(100) NOT NULL,
  entity      VARCHAR(50)  NULL,
  entity_id   CHAR(36)     NULL,
  old_value   JSON         NULL,
  new_value   JSON         NULL,
  ip_address  VARCHAR(45)  NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE INDEX idx_audit_user    ON audit_logs(user_id);
CREATE INDEX idx_audit_action  ON audit_logs(action);
CREATE INDEX idx_audit_created ON audit_logs(created_at);
