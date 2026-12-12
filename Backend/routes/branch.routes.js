const express = require('express');
const router = express.Router();
const { createBranch, listBranches } = require('../controllers/branchController');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');

router.use(authenticate);
router.post('/', requireRole('SUPER_ADMIN'), createBranch);
router.get('/', requireRole('SUPER_ADMIN', 'BRANCH_ADMIN'), listBranches);

module.exports = router;
