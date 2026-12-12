const { normalizeRows } = require('../utils/oracleRows');
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');
const { logAction } = require('../utils/auditLogger');

async function createSale(req, res) {
  const { customer_id, items } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'items array is required' });
  }
  const branchId = req.user.branch_id;
  if (!branchId) return res.status(400).json({ error: 'This account has no branch assigned' });
  for (const item of items) {
    if (!item.medicine_id || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0) {
      return res.status(400).json({ error: 'Each item requires a medicine_id and positive integer quantity' });
    }
  }

  let connection;
  try {
    connection = await getConnection();
    if (customer_id) {
      const customer = await connection.execute(
        `SELECT id FROM customers WHERE id = :customerId AND branch_id = :branchId`,
        { customerId: customer_id, branchId }
      );
      if (!customer.rows.length) {
        await connection.rollback();
        return res.status(400).json({ error: 'Customer does not belong to this branch' });
      }
    }
    let total = 0;
    const pricedItems = [];
    for (const item of items) {
      const medicine = await connection.execute(
        `SELECT unit_price FROM medicines WHERE id = :medicineId`,
        { medicineId: item.medicine_id }
      );
      if (!medicine.rows.length) {
        await connection.rollback();
        return res.status(400).json({ error: `Medicine ${item.medicine_id} does not exist` });
      }
      const unitPrice = Number(medicine.rows[0].UNIT_PRICE);
      const subtotal = unitPrice * Number(item.quantity);
      total += subtotal;
      pricedItems.push({ medicineId: item.medicine_id, quantity: Number(item.quantity), subtotal });
    }

    const saleResult = await connection.execute(
      `INSERT INTO sales (branch_id, user_id, customer_id, total_amount)
       VALUES (:branchId, :userId, :customerId, :total) RETURNING id INTO :id`,
      {
        branchId, userId: req.user.id, customerId: customer_id || null, total,
        id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      { autoCommit: false }
    );
    const saleId = saleResult.outBinds.id[0];

    for (const item of pricedItems) {
      await connection.execute(
        `INSERT INTO sale_items (sale_id, medicine_id, quantity, subtotal)
         VALUES (:saleId, :medicineId, :quantity, :subtotal)`,
        { saleId, ...item }
      );
      const batches = await connection.execute(
        `SELECT id, quantity FROM stock
         WHERE branch_id = :branchId AND medicine_id = :medicineId AND quantity > 0
           AND (expiry_date IS NULL OR expiry_date >= TRUNC(SYSDATE))
         ORDER BY expiry_date NULLS LAST, id FOR UPDATE`,
        { branchId, medicineId: item.medicineId }
      );
      let remaining = item.quantity;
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
        return res.status(400).json({ error: `Insufficient stock for medicine ${item.medicineId}` });
      }
    }

    await connection.commit();
    await logAction({ userId: req.user.id, branchId, action: 'CREATE_SALE', tableName: 'sales', recordId: saleId, ipAddress: req.ip });
    res.status(201).json({ success: true, sale_id: saleId, total_amount: total });
  } catch (err) {
    if (connection) await connection.rollback();
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

async function listSales(req, res) {
  let connection;
  try {
    connection = await getConnection();
    const isSuperAdmin = req.user.role === 'SUPER_ADMIN';
    const sql = `SELECT id, branch_id, user_id, customer_id, sale_date, total_amount FROM sales
                 ${isSuperAdmin ? '' : 'WHERE branch_id = :branchId'} ORDER BY id DESC`;
    const binds = isSuperAdmin ? {} : { branchId: req.user.branch_id };
    const result = await connection.execute(sql, binds);
    res.json({ success: true, sales: normalizeRows(result.rows) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  } finally {
    if (connection) await connection.close();
  }
}

module.exports = { createSale, listSales };
