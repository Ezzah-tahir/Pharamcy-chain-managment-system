const { getConnection } = require('../config/db');

// Writes one row to AUDIT_LOGS. Called from controllers after logins,
// creates, updates, deletes, backups and restores (requirement 2.5).
async function logAction({ userId = null, branchId = null, action, tableName = null, recordId = null, ipAddress = null }) {
  let connection;
  try {
    connection = await getConnection();
    await connection.execute(
      `INSERT INTO audit_logs (user_id, branch_id, action, table_name, record_id, ip_address)
       VALUES (:userId, :branchId, :action, :tableName, :recordId, :ipAddress)`,
      { userId, branchId, action, tableName, recordId, ipAddress },
      { autoCommit: true }
    );
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { logAction };
