const { normalizeRows } = require('../utils/oracleRows');
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');
const { logAction } = require('../utils/auditLogger');

// MODULE 2: Finance / expense records and reports, per branch.
async function createFinanceRecord(req, res) {
  const { category, amount, description } = req.body;
  if (!category || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    return res.status(400).json({ error: 'category and a positive amount are required' });
  }
  const branchId = req.user.role === 'SUPER_ADMIN' ? req.body.branch_id : req.user.branch_id;
  if (!branchId) return res.status(400).json({ error: 'branch_id is required' });

  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `INSERT INTO finance_records (branch_id, category, amount, description)
       VALUES (:branchId, :category, :amount, :description) RETURNING id INTO :id`,
      {
        branchId, category, amount: Number(amount), description: description || null,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      { autoCommit: true }
    );
    const newId = result.outBinds.id[0];
    await logAction({ userId: req.user.id, branchId, action: 'CREATE_FINANCE_RECORD', tableName: 'finance_records', recordId: newId, ipAddress: req.ip });
    res.status(201).json({ success: true, id: newId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function listFinanceRecords(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const isSuperAdmin = req.user.role === 'SUPER_ADMIN';
    const sql = `SELECT id, branch_id, category, amount, record_date, description FROM finance_records
                 ${isSuperAdmin ? '' : 'WHERE branch_id = :branchId'} ORDER BY record_date DESC`;
    const binds = isSuperAdmin ? {} : { branchId: req.user.branch_id };
    const result = await connection.execute(sql, binds);
    res.json({ success: true, records: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function financeSummary(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const isSuperAdmin = req.user.role === 'SUPER_ADMIN';
    const sql = `SELECT branch_id, category, SUM(amount) AS total
                 FROM finance_records
                 ${isSuperAdmin ? '' : 'WHERE branch_id = :branchId'}
                 GROUP BY branch_id, category ORDER BY branch_id, category`;
    const binds = isSuperAdmin ? {} : { branchId: req.user.branch_id };
    const result = await connection.execute(sql, binds);
    res.json({ success: true, summary: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { createFinanceRecord, listFinanceRecords, financeSummary };
