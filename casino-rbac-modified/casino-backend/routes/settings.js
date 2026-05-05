// ===== Routes: /api/settings — owner only =====
const router = require('express').Router();
const db = require('../database/db');
const { authenticate, authorize } = require('../middleware/auth');

router.use(authenticate);
router.use(authorize('owner'));

router.get('/',  (req, res) => res.json({ settings: db.settings }));

router.patch('/', (req, res) => {
  const allowed = ['platform_name','currency','min_deposit','max_withdrawal_per_day','agent_commission','kyc_required'];
  allowed.forEach(f => { if (req.body[f] !== undefined) db.settings[f] = req.body[f]; });
  res.json({ settings: db.settings, message: 'Settings saved' });
});

module.exports = router;
