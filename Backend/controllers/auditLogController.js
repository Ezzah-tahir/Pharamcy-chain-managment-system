const { normalizeRows } = require('../utils/oracleRows');
const { getConnection } = require('../config/db');

// Read-only by design: no update/delete route exists anywhere for this table (requirement 2.5).
async function listLogs(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `SELECT id, user_id, branch_id, action, table_name, record_id, log_timestamp, ip_address
       FROM audit_logs ORDER BY log_timestamp DESC FETCH FIRST 500 ROWS ONLY`
    );
    res.json({ success: true, logs: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { listLogs };
