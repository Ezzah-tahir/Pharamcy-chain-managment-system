const { normalizeRows } = require('../utils/oracleRows');
const { getConnection } = require('../config/db');

async function listUsers(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const isSuperAdmin = req.user.role === 'SUPER_ADMIN';
    const sql = `SELECT id, name, email, role, branch_id FROM users
                 ${isSuperAdmin ? '' : 'WHERE branch_id = :branchId'} ORDER BY id`;
    const binds = isSuperAdmin ? {} : { branchId: req.user.branch_id };
    const result = await connection.execute(sql, binds);
    res.json({ success: true, users: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { listUsers };
