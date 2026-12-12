const express = require('express');
const router = express.Router();
const { listLogs } = require('../controllers/auditLogController');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');

router.use(authenticate);
router.get('/', requireRole('SUPER_ADMIN'), listLogs);
// Intentionally no PUT or DELETE route: logs must never be editable (requirement 2.5).

module.exports = router;
