const fs = require('fs');
const path = require('path');
const oracledb = require('oracledb');
const { getConnection } = require('../config/db');

const TABLES = [
  'branches', 'users', 'medicines', 'suppliers', 'customers', 'stock',
  'purchase_orders', 'purchase_order_items', 'sales', 'sale_items',
  'stock_transfers', 'finance_records', 'audit_logs', 'backups',
];

// Stored OUTSIDE the project/live-DB path on purpose (requirement 2.4:
// backups must survive an attack that wipes the live database).
const BACKUP_ROOT = process.env.BACKUP_DIR
  ? path.resolve(__dirname, '..', process.env.BACKUP_DIR)
  : path.join(__dirname, '..', '..', 'pharmacy_backups');

async function performBackup(performedByUserId) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(BACKUP_ROOT, timestamp);
  fs.mkdirSync(backupDir, { recursive: true });

  let connection;
  try {
    connection = await getConnection();
    for (const table of TABLES) {
      const result = await connection.execute(`SELECT * FROM ${table}`, [], {
        outFormat: oracledb.OUT_FORMAT_OBJECT,
      });
      fs.writeFileSync(path.join(backupDir, `${table}.json`), JSON.stringify(result.rows, null, 2));
    }
    await connection.execute(
      `INSERT INTO backups (performed_by, file_location, status) VALUES (:performedBy, :location, 'SUCCESS')`,
      { performedBy: performedByUserId || null, location: backupDir },
      { autoCommit: true }
    );
    return { success: true, location: backupDir };
  } catch (err) {
    if (connection) {
      try {
        await connection.execute(
          `INSERT INTO backups (performed_by, file_location, status) VALUES (:performedBy, :location, 'FAILED')`,
          { performedBy: performedByUserId || null, location: backupDir },
          { autoCommit: true }
        );
      } catch (e) {
        console.error('Failed to log failed backup:', e.message);
      }
    }
    throw err;
  } finally {
    if (connection) await connection.close();
  }
}

async function restoreBackup(backupDir) {
  const resolved = path.resolve(backupDir);
  const root = path.resolve(BACKUP_ROOT);
  if (!resolved.startsWith(root + path.sep)) {
    throw new Error('Invalid backup location');
  }
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    throw new Error('Backup does not exist');
  }
  // Validate the complete backup before deleting any live records.
  for (const table of TABLES) {
    const filePath = path.join(resolved, `${table}.json`);
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      throw new Error(`Backup is incomplete: missing ${table}.json`);
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(parsed) || parsed.some((row) =>
      !row || typeof row !== 'object' || Array.isArray(row) ||
      Object.keys(row).some((column) => !/^[A-Z][A-Z0-9_]*$/.test(column))
    )) throw new Error(`Invalid backup data for ${table}`);
  }
  let connection;
  try {
    connection = await getConnection();
    const reverseOrder = [...TABLES].reverse();
    for (const table of reverseOrder) {
      await connection.execute(`DELETE FROM ${table}`);
    }
    for (const table of TABLES) {
      const filePath = path.join(resolved, `${table}.json`);
      if (!fs.existsSync(filePath)) continue;
      const rows = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      for (const sourceRow of rows) {
        const row = { ...sourceRow };
        for (const key of ['ORDER_DATE', 'SALE_DATE', 'TRANSFER_DATE', 'EXPIRY_DATE',
          'RECORD_DATE', 'LOG_TIMESTAMP', 'BACKUP_DATE', 'LOCKED_UNTIL']) {
          if (typeof row[key] === 'string' && !Number.isNaN(Date.parse(row[key]))) {
            row[key] = new Date(row[key]);
          }
        }
        const columns = Object.keys(row);
        const placeholders = columns.map((c) => `:${c}`).join(', ');
        await connection.execute(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`, row);
      }
    }
    await connection.commit();
    return { success: true };
  } catch (err) {
    if (connection) await connection.rollback();
    throw err;
  } finally {
    if (connection) await connection.close();
  }
}

function listBackups() {
  if (!fs.existsSync(BACKUP_ROOT)) return [];
  return fs.readdirSync(BACKUP_ROOT).sort().reverse();
}

module.exports = { performBackup, restoreBackup, listBackups, BACKUP_ROOT };
