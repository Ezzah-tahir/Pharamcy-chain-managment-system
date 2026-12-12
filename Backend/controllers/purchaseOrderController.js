const { normalizeRows } = require('../utils/oracleRows');
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');
const { logAction } = require('../utils/auditLogger');

async function createPurchaseOrder(req, res) {
  const { supplier_id, items } = req.body; // items: [{ medicine_id, quantity, unit_cost }]
  if (!supplier_id || !Array.isArray(items) || items.length === 0 ||
      items.some((item) => !item.medicine_id || !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0 || !Number.isFinite(Number(item.unit_cost)) || Number(item.unit_cost) < 0)) {
    return res.status(400).json({ error: 'supplier_id and valid items (medicine_id, positive integer quantity, non-negative unit_cost) are required' });
  }
  const branchId = req.user.role === 'SUPER_ADMIN' ? req.body.branch_id : req.user.branch_id;
  if (!branchId) return res.status(400).json({ error: 'branch_id is required' });

  let connection;
  try {
    connection = await getConnection();
    const poResult = await connection.execute(
      `INSERT INTO purchase_orders (branch_id, supplier_id, status)
       VALUES (:branchId, :supplierId, 'PENDING') RETURNING id INTO :id`,
      {
        branchId, supplierId: supplier_id,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      { autoCommit: false }
    );
    const poId = poResult.outBinds.id[0];

    for (const item of items) {
      await connection.execute(
        `INSERT INTO purchase_order_items (po_id, medicine_id, quantity, unit_cost)
         VALUES (:poId, :medicineId, :quantity, :unitCost)`,
        { poId, medicineId: item.medicine_id, quantity: item.quantity, unitCost: item.unit_cost }
      );
    }

    await connection.commit();
    await logAction({ userId: req.user.id, branchId, action: 'CREATE_PURCHASE_ORDER', tableName: 'purchase_orders', recordId: poId, ipAddress: req.ip });
    res.status(201).json({ success: true, id: poId });
  } catch (err) {
    if (connection) await connection.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

// Marks a PO as RECEIVED and adds its items into that branch's stock.
async function receivePurchaseOrder(req, res) {
  const { id } = req.params;
  let connection;
  try {
    connection = await getConnection();
    const poResult = await connection.execute(
      `SELECT branch_id, status FROM purchase_orders WHERE id = :id FOR UPDATE`,
      { id }
    );
    if (poResult.rows.length === 0) return res.status(404).json({ error: 'Purchase order not found' });
    const { BRANCH_ID: branchId, STATUS: status } = poResult.rows[0];
    if (req.user.role !== 'SUPER_ADMIN' && Number(req.user.branch_id) !== Number(branchId)) {
      return res.status(403).json({ error: 'Cannot receive a purchase order for another branch' });
    }
    if (status === 'RECEIVED') return res.status(400).json({ error: 'Already received' });

    const itemsResult = await connection.execute(
      `SELECT medicine_id, quantity FROM purchase_order_items WHERE po_id = :id`,
      { id }
    );

    for (const item of itemsResult.rows) {
      const { MEDICINE_ID: medicineId, QUANTITY: quantity } = item;
      await connection.execute(
        `INSERT INTO stock (branch_id, medicine_id, quantity)
         VALUES (:branchId, :medicineId, :qty)`,
        { branchId, medicineId, qty: quantity }
      );
    }

    await connection.execute(`UPDATE purchase_orders SET status = 'RECEIVED' WHERE id = :id`, { id });
    await connection.commit();
    await logAction({ userId: req.user.id, branchId, action: 'RECEIVE_PURCHASE_ORDER', tableName: 'purchase_orders', recordId: id, ipAddress: req.ip });
    res.json({ success: true, message: 'Purchase order received and stock updated' });
  } catch (err) {
    if (connection) await connection.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function listPurchaseOrders(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const isSuperAdmin = req.user.role === 'SUPER_ADMIN';
    const sql = `SELECT id, branch_id, supplier_id, order_date, status FROM purchase_orders
                 ${isSuperAdmin ? '' : 'WHERE branch_id = :branchId'} ORDER BY id DESC`;
    const binds = isSuperAdmin ? {} : { branchId: req.user.branch_id };
    const result = await connection.execute(sql, binds);
    res.json({ success: true, purchase_orders: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { createPurchaseOrder, receivePurchaseOrder, listPurchaseOrders };
