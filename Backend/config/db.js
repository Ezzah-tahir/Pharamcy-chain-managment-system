const oracledb = require('oracledb');
require('dotenv').config();

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
let pool;

async function initPool() {
  if (pool) return pool;
  if (!process.env.DB_USER || !process.env.DB_PASSWORD || !process.env.DB_CONNECT_STRING) {
    throw new Error('DB_USER, DB_PASSWORD and DB_CONNECT_STRING must be configured in .env');
  }
  pool = await oracledb.createPool({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    connectString: process.env.DB_CONNECT_STRING, // e.g. localhost:1521/XEPDB1
    poolMin: 2,
    poolMax: 10,
    poolIncrement: 1,
  });
  console.log('Oracle connection pool created');
}

async function getConnection() {
  if (!pool) throw new Error('Oracle connection pool has not been initialized');
  return pool.getConnection();
}

async function closePool() {
  if (pool) {
    await pool.close(0);
  }
}

module.exports = { initPool, getConnection, closePool };
