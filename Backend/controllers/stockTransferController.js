const { normalizeRows } = require('../utils/oracleRows');
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');
const { logAction } = require('../utils/auditLogger');

// MODULE 1: Stock Transfer between branches.
async function requestTransfer(req, res) {
  const { to_branch_id, medicine_id, quantity } = req.body;
  const from_branch_id = req.user.role === 'SUPER_ADMIN' ? req.body.from_branch_id : req.user.branch_id;
  if (!to_branch_id || !medicine_id || !Number.isInteger(Number(quantity)) || Number(quantity) <= 0 || !from_branch_id) {
    return res.status(400).json({ error: 'to_branch_id, medicine_id, quantity are required' });
  }
  if (Number(to_branch_id) === Number(from_branch_id)) {
    return res.status(400).json({ error: 'Cannot transfer to the same branch' });
  }

  let connection;
  try {
    connection = await getConnection();
    const result = await connection.execute(
      `INSERT INTO stock_transfers (from_branch_id, to_branch_id, medicine_id, quantity, status, requested_by)
       VALUES (:from_branch_id, :to_branch_id, :medicine_id, :quantity, 'PENDING', :requested_by)
       RETURNING id INTO :id`,
      {
        from_branch_id, to_branch_id, medicine_id, quantity, requested_by: req.user.id,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      { autoCommit: true }
    );
    const transferId = result.outBinds.id[0];
    await logAction({ userId: req.user.id, branchId: from_branch_id, action: 'REQUEST_TRANSFER', tableName: 'stock_transfers', recordId: transferId, ipAddress: req.ip });
    res.status(201).json({ success: true, id: transferId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function approveTransfer(req, res) {
  const { id } = req.params;
  let connection;
  try {
    connection = await getConnection();
    const transferResult = await connection.execute(
      `SELECT from_branch_id, to_branch_id, medicine_id, quantity, status FROM stock_transfers WHERE id = :id FOR UPDATE`,
      { id }
    );
    if (transferResult.rows.length === 0) return res.status(404).json({ error: 'Transfer not found' });
    const { FROM_BRANCH_ID: fromBranchId, TO_BRANCH_ID: toBranchId,
      MEDICINE_ID: medicineId, QUANTITY: quantity, STATUS: status } = transferResult.rows[0];
    if (status !== 'PENDING') return res.status(400).json({ error: 'Transfer already processed' });

    if (req.user.role !== 'SUPER_ADMIN' && Number(req.user.branch_id) !== Number(fromBranchId)) {
      return res.status(403).json({ error: 'Only the sending branch or Super Admin can approve this transfer' });
    }

    const batches = await connection.execute(
      `SELECT id, quantity FROM stock
       WHERE branch_id = :fromBranchId AND medicine_id = :medicineId AND quantity > 0
       ORDER BY expiry_date NULLS LAST, id FOR UPDATE`,
      { fromBranchId, medicineId }
    );
    let remaining = Number(quantity);
    for (const batch of batches.rows) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, Number(batch.QUANTITY));
      await connection.execute(
        `UPDATE stock SET quantity = quantity - :take WHERE id = :id`,
        { take, id: batch.ID }
      );
      remaining -= take;
    }
    if (remaining > 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'Insufficient stock or stock record not found' });
    }
    await connection.execute(
      `INSERT INTO stock (branch_id, medicine_id, quantity)
       VALUES (:toBranchId, :medicineId, :qty)`,
      { toBranchId, medicineId, qty: quantity }
    );

    await connection.execute(`UPDATE stock_transfers SET status = 'COMPLETED' WHERE id = :id`, { id });
    await connection.commit();
    await logAction({ userId: req.user.id, branchId: fromBranchId, action: 'APPROVE_TRANSFER', tableName: 'stock_transfers', recordId: id, ipAddress: req.ip });
    res.json({ success: true, message: 'Transfer completed' });
  } catch (err) {
    if (connection) await connection.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function listTransfers(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const isSuperAdmin = req.user.role === 'SUPER_ADMIN';
    const sql = `SELECT id, from_branch_id, to_branch_id, medicine_id, quantity, status, transfer_date
                 FROM stock_transfers
                 ${isSuperAdmin ? '' : 'WHERE from_branch_id = :branchId OR to_branch_id = :branchId'}
                 ORDER BY id DESC`;
    const binds = isSuperAdmin ? {} : { branchId: req.user.branch_id };
    const result = await connection.execute(sql, binds);
    res.json({ success: true, transfers: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { requestTransfer, approveTransfer, listTransfers };
