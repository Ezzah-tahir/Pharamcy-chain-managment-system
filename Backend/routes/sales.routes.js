const express = require('express');
const router = express.Router();
const { createSale, listSales } = require('../controllers/salesController');
const authenticate = require('../middleware/auth');

router.use(authenticate);
router.get('/', listSales);
router.post('/', createSale);

module.exports = router;
