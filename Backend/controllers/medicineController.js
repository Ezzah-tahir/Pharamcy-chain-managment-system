const { logAction } = require('../utils/auditLogger');
const { normalizeRows } = require('../utils/oracleRows');
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');

async function createMedicine(req, res) {
  const { name, category, unit_price, requires_prescription } = req.body;
  if (!name || unit_price == null) {
    return res.status(400).json({ error: 'name and unit_price are required' });
  }
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `INSERT INTO medicines (name, category, unit_price, requires_prescription)
       VALUES (:name, :category, :unit_price, :rp) RETURNING id INTO :id`,
      {
        name, category: category || null, unit_price,
        rp: requires_prescription ? 1 : 0,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      { autoCommit: true }
    );
    const newId = result.outBinds.id[0];
    await logAction({ userId: req.user.id, branchId: req.user.branch_id, action: 'CREATE_MEDICINE', tableName: 'medicines', recordId: newId, ipAddress: req.ip });
    res.status(201).json({ success: true, id: newId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function listMedicines(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `SELECT id, name, category, unit_price, requires_prescription FROM medicines ORDER BY id`
    );
    res.json({ success: true, medicines: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { createMedicine, listMedicines };
