const express = require('express');
const helmet = require('helmet');
const cron = require('node-cron');
require('dotenv').config();

const { initPool, closePool } = require('./config/db');
const { performBackup } = require('./backup/backupService');

const authRoutes = require('./routes/auth.routes');
const branchRoutes = require('./routes/branch.routes');
const userRoutes = require('./routes/user.routes');
const medicineRoutes = require('./routes/medicine.routes');
const supplierRoutes = require('./routes/supplier.routes');
const customerRoutes = require('./routes/customer.routes');
const stockRoutes = require('./routes/stock.routes');
const purchaseOrderRoutes = require('./routes/purchaseOrder.routes');
const salesRoutes = require('./routes/sales.routes');
const stockTransferRoutes = require('./routes/stockTransfer.routes');
const financeRoutes = require('./routes/finance.routes');
const auditLogRoutes = require('./routes/auditLog.routes');
const backupRoutes = require('./routes/backup.routes');
const testRoutes = require('./routes/test.routes');

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(helmet());

app.use('/api/auth', authRoutes);
app.use('/api/branches', branchRoutes);
app.use('/api/users', userRoutes);
app.use('/api/medicines', medicineRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/stock', stockRoutes);
app.use('/api/purchase-orders', purchaseOrderRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/stock-transfers', stockTransferRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api', testRoutes);

app.get('/', (req, res) => {
  res.json({ message: 'Pharmacy Chain Management System API running' });
});

const PORT = process.env.PORT || 3000;

initPool()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

    // Automatic daily backup at 2 AM (requirement 2.4), on top of the
    // manual "Backup Now" endpoint at POST /api/backup/run.
    cron.schedule('0 2 * * *', async () => {
      try {
        const result = await performBackup(null);
        console.log('Scheduled backup completed:', result.location);
      } catch (err) {
        console.error('Scheduled backup failed:', err.message);
      }
    });
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });

process.on('SIGINT', async () => {
  await closePool();
  process.exit(0);
});
