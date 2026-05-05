-- =====================================================
-- 777Casino — Seed Data
-- Run after init.sql
-- =====================================================

-- Default settings
INSERT INTO settings (`key`, `value`) VALUES
  ('platform_name',          '777Casino Pro'),
  ('currency',               'USD'),
  ('min_deposit',            '10'),
  ('max_withdrawal_per_day', '5000'),
  ('agent_commission',       '3'),
  ('kyc_required',           'mandatory'),
  ('maintenance_mode',       'false'),
  ('max_bet',                '5000'),
  ('min_bet',                '0.10')
ON DUPLICATE KEY UPDATE `value` = VALUES(`value`);

-- Default providers
INSERT INTO providers (id, name, category, api_version, games_count, status) VALUES
  (UUID(), 'Pragmatic Play',  'Slots + Live',  'v3', 120, 'active'),
  (UUID(), 'Evolution Gaming','Live Casino',   'v2', 45,  'active'),
  (UUID(), 'Amatic',          'Slots',         'v1', 82,  'active'),
  (UUID(), 'Novomatic',       'Slots',         NULL, 60,  'pending'),
  (UUID(), 'NetEnt',          'Slots',         'v2', 70,  'active'),
  (UUID(), 'Microgaming',     'Slots',         'v2', 90,  'active')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Default bonuses
INSERT INTO bonuses (id, name, type, value, max_amount, wagering, status) VALUES
  (UUID(), 'Welcome Bonus',    'deposit_match', '100%', 500,  30, 'active'),
  (UUID(), 'Free Spins Friday','free_spins',    '50',   NULL, 20, 'active'),
  (UUID(), 'VIP Cashback',     'cashback',      '10%',  NULL, 5,  'active'),
  (UUID(), 'Reload Monday',    'reload',        '50%',  200,  25, 'active');
