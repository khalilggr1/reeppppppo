// ===== Routes: /api/kyc =====
const router = require('express').Router();
const { randomUUID: uuidv4 } = require('crypto');
const { authenticate, authorize } = require('../middleware/auth');

// In production: use multer for file uploads + cloud storage (S3/Cloudinary)
const kycDocs = []; // in-memory for demo

router.use(authenticate);

// ── GET /api/kyc — list all docs (admin) ─────────────────────
router.get('/', authorize('owner', 'super_agent', 'cashier'), (req, res) => {
  const { status } = req.query;
  const list = status ? kycDocs.filter(d => d.status === status) : kycDocs;
  res.json({ documents: list, total: list.length });
});

// ── GET /api/kyc/my — get my docs ────────────────────────────
router.get('/my', (req, res) => {
  const myDocs = kycDocs.filter(d => d.user_id === req.user.id);
  res.json({ documents: myDocs });
});

// ── POST /api/kyc/submit — submit document ───────────────────
router.post('/submit', (req, res) => {
  const { type, file_path } = req.body;
  const validTypes = ['passport','id_card','driver_license','utility_bill','bank_statement'];
  if (!validTypes.includes(type)) return res.status(400).json({ error: 'Invalid document type' });

  const doc = {
    id:           uuidv4(),
    user_id:      req.user.id,
    username:     req.user.username,
    type,
    file_path:    file_path || '/uploads/placeholder.jpg',
    status:       'pending',
    submitted_at: new Date().toISOString(),
    reviewed_at:  null,
    note:         null,
  };
  kycDocs.push(doc);
  res.status(201).json({ document: doc, message: 'Document submitted for review' });
});

// ── PATCH /api/kyc/:id/approve ────────────────────────────────
router.patch('/:id/approve', authorize('owner', 'super_agent', 'cashier'), (req, res) => {
  const doc = kycDocs.find(d => d.id === req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  doc.status      = 'approved';
  doc.reviewed_by = req.user.id;
  doc.reviewed_at = new Date().toISOString();

  // Update user KYC status
  const db = require('../database/db');
  const user = db.findById(doc.user_id);
  if (user) { user.status = 'active'; user.kyc_verified = true; }

  res.json({ document: doc, message: 'KYC approved — user activated' });
});

// ── PATCH /api/kyc/:id/reject ─────────────────────────────────
router.patch('/:id/reject', authorize('owner', 'super_agent', 'cashier'), (req, res) => {
  const doc = kycDocs.find(d => d.id === req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  doc.status      = 'rejected';
  doc.reviewed_by = req.user.id;
  doc.reviewed_at = new Date().toISOString();
  doc.note        = req.body.note || 'Document rejected';
  res.json({ document: doc, message: 'KYC rejected' });
});

module.exports = router;
