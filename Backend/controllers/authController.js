const oracledb = require('oracledb');
const { getConnection } = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/hash');
const { signToken } = require('../utils/jwt');
const { logAction } = require('../utils/auditLogger');

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

// Super Admin creates Branch Admins (and branches, via branchController).
// Branch Admin creates Users for their OWN branch only (requirement 2.2).
async function register(req, res) {
  const { name, email, password, role, branch_id } = req.body;
  if (!name || !email || typeof password !== 'string' || !role) {
    return res.status(400).json({ error: 'name, email, password, role are required' });
  }

  if (Buffer.byteLength(password, 'utf8') < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Password must be between 8 and 72 UTF-8 bytes' });
  }
  if (!['BRANCH_ADMIN', 'USER'].includes(role)) {
    return res.status(400).json({ error: 'Only BRANCH_ADMIN and USER accounts can be registered' });
  }
  if (req.user.role === 'SUPER_ADMIN' && role !== 'BRANCH_ADMIN') {
    return res.status(403).json({ error: 'Super Admin can create Branch Admin accounts only' });
  }
  if (req.user.role === 'BRANCH_ADMIN') {
    if (role !== 'USER') {
      return res.status(403).json({ error: 'Branch Admin can only create USER accounts' });
    }
    if (branch_id && Number(branch_id) !== Number(req.user.branch_id)) {
      return res.status(403).json({ error: 'Cannot create users for another branch' });
    }
  }

  const finalBranchId = req.user.role === 'BRANCH_ADMIN' ? req.user.branch_id : branch_id;
  if (role === 'BRANCH_ADMIN' && !finalBranchId) {
    return res.status(400).json({ error: 'branch_id is required for a Branch Admin' });
  }
  if (role === 'USER' && !finalBranchId) {
    return res.status(400).json({ error: 'branch_id is required for a User' });
  }

  let connection;
  try {
    const hashed = await hashPassword(password);
    connection = await getConnection();
    const result = await connection.execute(
      `INSERT INTO users (name, email, password_hash, role, branch_id)
       VALUES (:name, :email, :hashed, :role, :branch_id)
       RETURNING id INTO :id`,
      {
        name, email: String(email).trim().toLowerCase(), hashed, role,
        branch_id: finalBranchId || null,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      { autoCommit: true }
    );
    const newId = result.outBinds.id[0];
    await logAction({
      userId: req.user.id, branchId: req.user.branch_id, action: 'CREATE_USER',
      tableName: 'users', recordId: newId, ipAddress: req.ip,
    });
    res.status(201).json({ success: true, id: newId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function login(req, res) {
  const { email, password } = req.body;
  if (!email || typeof password !== 'string') {
    return res.status(400).json({ error: 'email and password are required' });
  }

  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `SELECT id, name, email, password_hash, role, branch_id, failed_attempts, locked_until
       FROM users WHERE email = :email`,
      { email: String(email).trim().toLowerCase() }
    );

    if (result.rows.length === 0) {
      await logAction({ action: 'LOGIN_FAILED', ipAddress: req.ip });
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    
    const user = result.rows[0];
    const { ID: id, NAME: name, EMAIL: userEmail, PASSWORD_HASH: passwordHash,
      ROLE: role, BRANCH_ID: branchId, FAILED_ATTEMPTS: failedAttempts,
      LOCKED_UNTIL: lockedUntil } = user;
    if (!passwordHash || typeof passwordHash !== 'string') {
      console.error('Login blocked: password_hash is missing or invalid for selected user');
      return res.status(500).json({ error: 'Account credentials are not configured correctly' });
    }

    if (lockedUntil && new Date(lockedUntil) > new Date()) {
      return res.status(423).json({ error: 'Account locked due to too many failed attempts. Try again later.' });
    }

    const match = await comparePassword(password, passwordHash);
    if (!match) {
      const newAttempts = (failedAttempts || 0) + 1;
      const lockUntil = newAttempts >= MAX_ATTEMPTS
        ? new Date(Date.now() + LOCK_MINUTES * 60000)
        : null;
      await connection.execute(
        `UPDATE users SET failed_attempts = :newAttempts, locked_until = :lockUntil WHERE id = :id`,
        { newAttempts, lockUntil, id },
        { autoCommit: true }
      );
      await logAction({ userId: id, branchId, action: 'LOGIN_FAILED', ipAddress: req.ip });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    await connection.execute(
      `UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = :id`,
      { id },
      { autoCommit: true }
    );

    const token = signToken({ id, role, branch_id: branchId });
    await logAction({ userId: id, branchId, action: 'LOGIN_SUCCESS', ipAddress: req.ip });
    res.json({ success: true, token, user: { id, name, email: userEmail, role, branch_id: branchId } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { register, login };
