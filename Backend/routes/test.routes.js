const { normalizeRows } = require('../utils/oracleRows');
const express = require('express');
const router = express.Router();
const { getConnection } = require('../config/db');

// Quick sanity check: confirms the app can reach Oracle and see your tables.
router.get('/test-db', async (req, res) => {
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute('SELECT table_name FROM user_tables ORDER BY table_name');
    res.json({ success: true, tables: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (e) {
        console.error('Error closing connection:', e);
      }
    }
  }
});

module.exports = router;
