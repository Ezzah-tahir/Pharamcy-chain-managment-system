const express = require('express');
const router = express.Router();
const { createCustomer, listCustomers } = require('../controllers/customerController');
const authenticate = require('../middleware/auth');

router.use(authenticate);
router.get('/', listCustomers);
router.post('/', createCustomer);

module.exports = router;
