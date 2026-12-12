const { normalizeRows } = require('../utils/oracleRows');
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');
const { logAction } = require('../utils/auditLogger');

async function createBranch(req, res) {
  const { name, city, phone } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `INSERT INTO branches (name, city, phone) VALUES (:name, :city, :phone)
       RETURNING id INTO :id`,
      {
        name, city: city || null, phone: phone || null,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      { autoCommit: true }
    );
    const newId = result.outBinds.id[0];
    await logAction({ userId: req.user.id, action: 'CREATE_BRANCH', tableName: 'branches', recordId: newId, ipAddress: req.ip });
    res.status(201).json({ success: true, id: newId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function listBranches(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(`SELECT id, name, city, phone FROM branches ORDER BY id`);
    res.json({ success: true, branches: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { createBranch, listBranches };
