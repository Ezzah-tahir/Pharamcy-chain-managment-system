const { logAction } = require('../utils/auditLogger');
const { normalizeRows } = require('../utils/oracleRows');
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');

async function createCustomer(req, res) {
  const { name, phone } = req.body;
  const branchId = req.user.role === 'SUPER_ADMIN' ? req.body.branch_id : req.user.branch_id;
  if (!branchId) return res.status(400).json({ error: 'branch_id is required' });
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `INSERT INTO customers (branch_id, name, phone) VALUES (:branchId, :name, :phone) RETURNING id INTO :id`,
      { branchId, name: name || null, phone: phone || null, id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } },
      { autoCommit: true }
    );
    const newId = result.outBinds.id[0];
    await logAction({ userId: req.user.id, branchId: req.user.branch_id, action: 'CREATE_CUSTOMER', tableName: 'customers', recordId: newId, ipAddress: req.ip });
    res.status(201).json({ success: true, id: newId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function listCustomers(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const isSuperAdmin = req.user.role === 'SUPER_ADMIN';
    const sql = `SELECT id, branch_id, name, phone FROM customers
                 ${isSuperAdmin ? '' : 'WHERE branch_id = :branchId'} ORDER BY id`;
    const binds = isSuperAdmin ? {} : { branchId: req.user.branch_id };
    const result = await connection.execute(sql, binds);
    res.json({ success: true, customers: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { createCustomer, listCustomers };
