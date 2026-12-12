const { logAction } = require('../utils/auditLogger');
const { normalizeRows } = require('../utils/oracleRows');
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');

async function createSupplier(req, res) {
  const { name, contact } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `INSERT INTO suppliers (name, contact) VALUES (:name, :contact) RETURNING id INTO :id`,
      { name, contact: contact || null, id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } },
      { autoCommit: true }
    );
    const newId = result.outBinds.id[0];
    await logAction({ userId: req.user.id, branchId: req.user.branch_id, action: 'CREATE_SUPPLIER', tableName: 'suppliers', recordId: newId, ipAddress: req.ip });
    res.status(201).json({ success: true, id: newId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function listSuppliers(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(`SELECT id, name, contact FROM suppliers ORDER BY id`);
    res.json({ success: true, suppliers: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { createSupplier, listSuppliers };
