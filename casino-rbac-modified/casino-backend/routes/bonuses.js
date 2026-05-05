// ===== Routes: /api/bonuses =====
const router = require('express').Router();
const { randomUUID: uuidv4 } = require('crypto');
const db = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);

// ── GET /api/bonuses ─────────────────────────────────────────
router.get('/', (req, res) => {
  const { status } = req.query;
  let list = db.bonuses;
  if (status) list = list.filter(b => b.status === status);
  res.json({ bonuses: list });
});

// ── POST /api/bonuses ─────────────────────────────────────────
router.post('/', authorize('owner', 'super_agent'), (req, res) => {
  const { name, type, value, max_amount, wagering } = req.body;
  if (!name || !type || !value) return res.status(400).json({ error: 'name, type, value required' });

  const bonus = {
    id:         uuidv4(),
    name, type, value,
    max_amount: max_amount || null,
    wagering:   parseInt(wagering) || 30,
    claims:     0,
    status:     'active',
    created_at: new Date().toISOString(),
  };
  db.bonuses.push(bonus);
  res.status(201).json({ bonus, message: 'Bonus created' });
});

// ── PATCH /api/bonuses/:id ────────────────────────────────────
router.patch('/:id', authorize('owner', 'super_agent'), (req, res) => {
  const bonus = db.bonuses.find(b => b.id === req.params.id);
  if (!bonus) return res.status(404).json({ error: 'Bonus not found' });
  ['name','type','value','max_amount','wagering','status'].forEach(f => {
    if (req.body[f] !== undefined) bonus[f] = req.body[f];
  });
  res.json({ bonus, message: 'Bonus updated' });
});

// ── POST /api/bonuses/:id/claim ────────────────────────────────
router.post('/:id/claim', (req, res) => {
  const bonus = db.bonuses.find(b => b.id === req.params.id);
  if (!bonus) return res.status(404).json({ error: 'Bonus not found' });
  if (bonus.status !== 'active') return res.status(400).json({ error: 'Bonus is not active' });
  bonus.claims += 1;
  res.json({ message: `Bonus "${bonus.name}" claimed successfully!`, bonus });
});

// ── DELETE /api/bonuses/:id ────────────────────────────────────
router.delete('/:id', authorize('owner'), (req, res) => {
  const idx = db.bonuses.findIndex(b => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Bonus not found' });
  db.bonuses.splice(idx, 1);
  res.json({ message: 'Bonus deleted' });
});

module.exports = router;
