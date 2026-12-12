const express = require('express');
const router = express.Router();
const { listUsers } = require('../controllers/userController');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');

router.use(authenticate);
router.get('/', requireRole('SUPER_ADMIN', 'BRANCH_ADMIN'), listUsers);

module.exports = router;
