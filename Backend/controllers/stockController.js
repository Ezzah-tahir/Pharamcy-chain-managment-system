const { logAction } = require('../utils/auditLogger');
const { normalizeRows } = require('../utils/oracleRows');
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');

async function listStock(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const isSuperAdmin = req.user.role === 'SUPER_ADMIN';
    const sql = `
      SELECT s.id, s.branch_id, s.medicine_id, m.name AS medicine_name,
             s.quantity, s.batch_no, s.expiry_date
      FROM stock s JOIN medicines m ON m.id = s.medicine_id
      ${isSuperAdmin ? '' : 'WHERE s.branch_id = :branchId'}
      ORDER BY s.id`;
    const binds = isSuperAdmin ? {} : { branchId: req.user.branch_id };
    const result = await connection.execute(sql, binds);
    res.json({ success: true, stock: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

// Branch isolation lives here: a Branch Admin/User can only ever write to
// their own branch_id, taken from the JWT, never from the request body.
async function addStock(req, res) {
  const { medicine_id, quantity, batch_no, expiry_date } = req.body;
  if (!medicine_id || !Number.isInteger(Number(quantity)) || Number(quantity) <= 0) {
    return res.status(400).json({ error: 'medicine_id and quantity are required' });
  }
  const branchId = req.user.role === 'SUPER_ADMIN' ? req.body.branch_id : req.user.branch_id;
  if (!branchId) return res.status(400).json({ error: 'branch_id is required' });

  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `INSERT INTO stock (branch_id, medicine_id, quantity, batch_no, expiry_date)
       VALUES (:branchId, :medicine_id, :quantity, :batch_no,
               CASE WHEN :expiry_date IS NULL THEN NULL ELSE TO_DATE(:expiry_date, 'YYYY-MM-DD') END)
       RETURNING id INTO :id`,
      {
        branchId, medicine_id, quantity, batch_no: batch_no || null,
        expiry_date: expiry_date || null,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      { autoCommit: true }
    );
    const newId = result.outBinds.id[0];
    await logAction({ userId: req.user.id, branchId: branchId, action: 'ADD_STOCK', tableName: 'stock', recordId: newId, ipAddress: req.ip });
    res.status(201).json({ success: true, id: newId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { listStock, addStock };
