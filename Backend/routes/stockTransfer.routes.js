const express = require('express');
const router = express.Router();
const { requestTransfer, approveTransfer, listTransfers } = require('../controllers/stockTransferController');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');

router.use(authenticate);
router.get('/', listTransfers);
router.post('/', requireRole('SUPER_ADMIN', 'BRANCH_ADMIN'), requestTransfer);
router.post('/:id/approve', requireRole('SUPER_ADMIN', 'BRANCH_ADMIN'), approveTransfer);

module.exports = router;
