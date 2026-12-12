const express = require('express');
const router = express.Router();
const { createPurchaseOrder, receivePurchaseOrder, listPurchaseOrders } = require('../controllers/purchaseOrderController');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');

router.use(authenticate);
router.get('/', listPurchaseOrders);
router.post('/', requireRole('SUPER_ADMIN', 'BRANCH_ADMIN'), createPurchaseOrder);
router.post('/:id/receive', requireRole('SUPER_ADMIN', 'BRANCH_ADMIN'), receivePurchaseOrder);

module.exports = router;
