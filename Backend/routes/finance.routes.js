const express = require('express');
const router = express.Router();
const { createFinanceRecord, listFinanceRecords, financeSummary } = require('../controllers/financeController');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');

router.use(authenticate);
router.get('/', listFinanceRecords);
router.get('/summary', financeSummary);
router.post('/', requireRole('SUPER_ADMIN', 'BRANCH_ADMIN'), createFinanceRecord);

module.exports = router;
