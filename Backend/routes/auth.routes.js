const express = require('express');
const router = express.Router();
const { register, login } = require('../controllers/authController');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const loginLimiter = require('../middleware/loginLimiter');

router.post('/login', loginLimiter, login);
router.post('/register', authenticate, requireRole('SUPER_ADMIN', 'BRANCH_ADMIN'), register);

module.exports = router;
