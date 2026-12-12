# Backend Audit and Correction Report

## Executive result

The uploaded backend had a confirmed Oracle row-format inconsistency. The four named list screens were receiving positional arrays, not objects. The login controller was also incompatible with object output, which explains the later bcrypt error. Additional array destructuring existed in purchase-order receiving and stock-transfer approval.

The corrected source now uses Oracle object rows consistently and returns lower-case snake_case JSON keys. Oracle-backed integration behavior remains unverified because this execution environment has no configured Oracle XE database or database credentials.

## Confirmed root causes

1. `config/db.js` had `oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT` commented out. node-oracledb therefore returned arrays by default.
2. Branch, user, medicine, supplier and other list controllers sent `result.rows` directly. Under the default array format, JSON looked like positional arrays such as `[1, "Branch", "City", "Phone"]`, while the React UI expected named properties such as `id`, `name`, `city` and `phone`. That explains missing names/IDs and display defaults such as PKR 0.00.
3. `authController.login` destructured the selected row as an array. Enabling object output changed the row to an object, making `passwordHash` undefined. `bcrypt.compare(password, undefined)` produces the observed “data and hash arguments required” failure.
4. `purchaseOrderController.receivePurchaseOrder` and `stockTransferController.approveTransfer` also destructured rows as arrays. They would fail after switching to object output.
5. Oracle object-row keys are uppercase by default. The API now normalizes them to lower-case snake_case so the frontend gets stable names.
6. The original seed script always inserted new branches/users/catalog rows. Re-running it could create duplicates and conflict with unique email constraints. The replacement seed checks for existing records and preserves existing user password hashes.

## Important additional corrections

- Enforced object output globally in `config/db.js`; added a shared `normalizeRows` utility and applied it to every list response, including the DB test route.
- Updated login to read `ID`, `NAME`, `EMAIL`, `PASSWORD_HASH`, `ROLE`, `BRANCH_ID`, `FAILED_ATTEMPTS` and `LOCKED_UNTIL` from Oracle object rows.
- Normalized email addresses for login/registration; added password input checks and required a unique JWT secret of at least 32 characters.
- Restricted registration roles: Super Admin creates Branch Admin accounts; Branch Admin creates USER accounts only for the JWT branch. Branch IDs are required for branch-owned accounts.
- Made seeding idempotent. Existing users and their password hashes are not reset.
- Added branch ownership to customers. The original schema had no `customers.branch_id`, so customer records could not be isolated by branch. Added this field to the fresh schema and supplied a one-time migration for existing databases. Legacy customer rows remain unassigned until reviewed by Super Admin.
- Fixed stock consumption so sales and transfers consume quantities from individual eligible stock batches rather than updating every matching batch row. Expired stock is excluded.
- Sales now use the medicine price stored in Oracle rather than trusting a price supplied by the frontend, validate quantities, and reject insufficient stock.
- Purchase-order receiving and transfer approval now lock their parent record while processing; purchase receipts create a separate stock row instead of increasing every matching batch.
- Purchase-order receipt now checks branch ownership and writes an audit event.
- Added audit events for medicine, supplier, customer and stock creation.
- Hardened backup restore: validates the selected backup directory and every required table file before deleting live rows, rejects unsafe column identifiers, and converts serialized date values back to JavaScript Date objects for Oracle binds.
- Updated cross-branch and XSS test scripts to match object-shaped API responses and to fail as inconclusive when required test tokens/data are missing.
- Added a JSON body size limit and focused Node test coverage.
- Excluded the uploaded `.env` and `node_modules` from the deliverable. The archive's `.env` may contain private values; create your own local `.env` from `.env.example`. Reinstall dependencies on the target Windows machine.

## API response shapes

All list responses retain their existing top-level wrapper, for example `{ "success": true, "branches": [...] }`. Each row inside the collection is now an object with lower-case keys, including:

- Branches: `id`, `name`, `city`, `phone`
- Users: `id`, `name`, `email`, `role`, `branch_id`
- Medicines: `id`, `name`, `category`, `unit_price`, `requires_prescription`
- Suppliers: `id`, `name`, `contact`
- Customers: `id`, `branch_id`, `name`, `phone`
- Stock: `id`, `branch_id`, `medicine_id`, `medicine_name`, `quantity`, `batch_no`, `expiry_date`

Other modules also return normalized object rows.

## Tests actually executed in this environment

- `node --check` on all 44 backend JavaScript source/test files: **44 passed syntax checks**.
- `node --test`: **4 passed, 1 skipped, 0 failed**.
  - Oracle row normalization tests: passed.
  - JWT payload and secret-validation tests: passed.
  - bcrypt hash/compare test: skipped because the uploaded native bcrypt binary is a Windows binary and cannot be loaded by this Linux test environment (`ERR_DLOPEN_FAILED`). It should run after reinstalling dependencies on Windows.
- No Oracle connection was available/configured here. Therefore no API endpoint, database write, seed operation, login against real seeded users, lockout, branch isolation against Oracle, backup, restore, cron backup, or attack script was executed. These are explicitly **not claimed as passed**.

## Remaining limitations / operator actions

1. Run the customer branch-scope migration once if your Oracle database already has the old `customers` table. Existing customers will have `BRANCH_ID = NULL`; Super Admin must assign them to the correct branch if they should be visible to branch users.
2. Run the backend against Oracle XE 21c and perform the integration checklist in `README.md`. The actual Oracle schema, constraints, credentials, data state and database service could not be inspected from this environment.
3. Backup/restore currently stores JSON table data and assumes the same schema already exists. Protect the backup directory because it contains user password hashes. Restore replaces table contents with the selected snapshot and must be tested only on a disposable database first.
4. Oracle identity sequence state after restoring a snapshot into a different, newly created database was not verified. Test subsequent inserts after restore; if restoring to a different database, the identity generators may need to be advanced to the restored maximum IDs.
5. Medicines and suppliers remain chain-wide reference catalogs by design. Branches are visible as shared branch metadata. Customers and operational records are branch-scoped.
6. The XSS probe checks the API response format only. Stored-XSS safety also depends on the React frontend rendering untrusted values as text and not using `dangerouslySetInnerHTML`.
7. Daily backup is scheduled for 2:00 AM in the server process's local timezone. Confirm the machine timezone and that the Node process stays running.

## Modified and added files

- `app.js`
- `config/db.js`
- `controllers/authController.js`
- `controllers/branchController.js`
- `controllers/customerController.js`
- `controllers/financeController.js`
- `controllers/medicineController.js`
- `controllers/purchaseOrderController.js`
- `controllers/salesController.js`
- `controllers/stockController.js`
- `controllers/stockTransferController.js`
- `controllers/supplierController.js`
- `controllers/userController.js`
- `controllers/auditLogController.js`
- `controllers/backupController.js`
- `backup/backupService.js`
- `seed/seed.js`
- `utils/jwt.js`
- `utils/oracleRows.js` (new)
- `routes/test.routes.js`
- `database/pharmacy_chain_schema.sql`
- `database/migrations/001_customer_branch_scope.sql` (new)
- `middleware` files were audited; no source change was required.
- `attack-system/crossBranchTest.js`
- `attack-system/xssTest.js`
- `attack-system/README.md`
- `.env.example`
- `package.json`
- `README.md`
- `tests/oracleRows.test.js` (new)
- `tests/authUtils.test.js` (new)
- `.gitignore` (new)
