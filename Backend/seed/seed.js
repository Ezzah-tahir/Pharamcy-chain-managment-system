require('dotenv').config();
const oracledb = require('oracledb');
const bcrypt = require('bcrypt');
const { initPool, getConnection, closePool } = require('../config/db');

async function run() {
  await initPool();
  let connection;
  try {
    connection = await getConnection();

    const branches = [
      { name: 'Pharmacy - Rawalpindi', city: 'Rawalpindi', phone: '051-1111111' },
      { name: 'Pharmacy - Islamabad', city: 'Islamabad', phone: '051-2222222' },
      { name: 'Pharmacy - Lahore', city: 'Lahore', phone: '042-3333333' },
    ];
    const branchIds = [];
    for (const branch of branches) {
      const found = await connection.execute(
        'SELECT id FROM branches WHERE name = :name', { name: branch.name }
      );
      if (found.rows.length) {
        branchIds.push(found.rows[0].ID);
      } else {
        const inserted = await connection.execute(
          `INSERT INTO branches (name, city, phone) VALUES (:name, :city, :phone)
           RETURNING id INTO :id`,
          { ...branch, id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } },
          { autoCommit: true }
        );
        branchIds.push(inserted.outBinds.id[0]);
      }
    }

    const seedUsers = [
      { name: 'Super Admin', email: 'superadmin@pharmacychain.com', password: 'SuperAdmin123!', role: 'SUPER_ADMIN', branchId: null },
      ...branchIds.flatMap((branchId, index) => [
        { name: `Branch Admin ${index + 1}`, email: `branchadmin${index + 1}@pharmacychain.com`, password: 'BranchAdmin123!', role: 'BRANCH_ADMIN', branchId },
        { name: `Cashier ${index + 1}`, email: `user${index + 1}@pharmacychain.com`, password: 'User123!', role: 'USER', branchId },
      ]),
    ];
    for (const user of seedUsers) {
      const existing = await connection.execute(
        'SELECT id FROM users WHERE email = :email', { email: user.email }
      );
      if (existing.rows.length) {
        console.log(`Preserved existing user: ${user.email}`);
        continue; // Never overwrite existing password hashes or recreate users.
      }
      const passwordHash = await bcrypt.hash(user.password, 10);
      await connection.execute(
        `INSERT INTO users (name, email, password_hash, role, branch_id)
         VALUES (:name, :email, :passwordHash, :role, :branchId)`,
        { name: user.name, email: user.email, passwordHash, role: user.role, branchId: user.branchId },
        { autoCommit: true }
      );
      console.log(`Created seed user: ${user.email} (initial password shown in README)`);
    }

    const medicines = [
      { name: 'Panadol 500mg', category: 'Analgesic', unit_price: 25.5, rp: 0 },
      { name: 'Augmentin 625mg', category: 'Antibiotic', unit_price: 350, rp: 1 },
      { name: 'Disprin', category: 'Analgesic', unit_price: 15, rp: 0 },
      { name: 'Brufen 400mg', category: 'NSAID', unit_price: 60, rp: 0 },
      { name: 'Zyrtec', category: 'Antihistamine', unit_price: 120, rp: 0 },
    ];
    const medicineIds = [];
    for (const medicine of medicines) {
      const found = await connection.execute(
        'SELECT id FROM medicines WHERE name = :name', { name: medicine.name }
      );
      let medicineId;
      if (found.rows.length) {
        medicineId = found.rows[0].ID;
      } else {
        const inserted = await connection.execute(
          `INSERT INTO medicines (name, category, unit_price, requires_prescription)
           VALUES (:name, :category, :unit_price, :rp) RETURNING id INTO :id`,
          { ...medicine, id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } },
          { autoCommit: true }
        );
        medicineId = inserted.outBinds.id[0];
      }
      medicineIds.push(medicineId);
    }

    for (const branchId of branchIds) {
      for (const medicineId of medicineIds) {
        const found = await connection.execute(
          'SELECT id FROM stock WHERE branch_id = :branchId AND medicine_id = :medicineId',
          { branchId, medicineId }
        );
        if (!found.rows.length) {
          await connection.execute(
            `INSERT INTO stock (branch_id, medicine_id, quantity, batch_no, expiry_date)
             VALUES (:branchId, :medicineId, 100, :batch, DATE '2027-06-30')`,
            { branchId, medicineId, batch: `B${branchId}${medicineId}` },
            { autoCommit: true }
          );
        }
      }
    }

    const supplier = await connection.execute(
      'SELECT id FROM suppliers WHERE name = :name', { name: 'MediSupply Pakistan' }
    );
    if (!supplier.rows.length) {
      await connection.execute(
        `INSERT INTO suppliers (name, contact) VALUES (:name, :contact)`,
        { name: 'MediSupply Pakistan', contact: '0300-1234567' },
        { autoCommit: true }
      );
    }

    console.log('Seed completed. Existing records and user password hashes were preserved.');
  } finally {
    if (connection) await connection.close();
    await closePool();
  }
}

run().catch((err) => {
  console.error('Seeding failed:', err.message);
  process.exit(1);
});
