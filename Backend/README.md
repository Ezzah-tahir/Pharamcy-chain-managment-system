# Pharmacy Chain Management System

Enterprise Systems semester project (20 marks) - converts a single-pharmacy
system into a secure, multi-branch enterprise system with attack testing,
backup/restore, and audit logging.

## Stack
- Node.js + Express
- Oracle Database XE 21c (via the `oracledb` driver, thin mode - no Instant
  Client needed)
- JWT-based auth, bcrypt password hashing

## 1. Setup

```bash
npm install
copy .env.example .env  # Windows PowerShell
```
Edit `.env` with your Oracle username/password, connect string (normally
`localhost:1521/XEPDB1`), and a unique `JWT_SECRET` containing at least 32
characters. Generate the JWT secret locally; never commit `.env`.

## 2. Create the schema
Run `database/pharmacy_chain_schema.sql` in SQL Developer, connected as
`pharmacy_app` (NOT system/admin). It creates all 14 tables.

For an existing database created from the previous version of this schema, run
`database/migrations/001_customer_branch_scope.sql` once as the schema owner.
It adds branch ownership to customers. Existing customer rows are preserved
with a NULL branch and are visible only to Super Admin until assigned.

## 3. Seed dummy data (3 branches, roles, medicines, stock)
```bash
npm run seed
```
The seed is idempotent: it adds missing demo records but preserves existing users and their password hashes. The demo credentials below apply only to users created by this seed script; an existing account's password is not reset.

## 4. Run the server
```bash
npm start
```
Visit `http://localhost:3000/api/test-db` to confirm the DB connection works. This endpoint returns the table names visible to the configured Oracle schema.

## Test logins (created by the seed script)

| Role          | Email                          | Password          | Branch |
|---------------|---------------------------------|-------------------|--------|
| Super Admin   | superadmin@pharmacychain.com    | SuperAdmin123!    | (all)  |
| Branch Admin  | branchadmin1@pharmacychain.com  | BranchAdmin123!   | 1 (Rawalpindi) |
| Branch Admin  | branchadmin2@pharmacychain.com  | BranchAdmin123!   | 2 (Islamabad)  |
| Branch Admin  | branchadmin3@pharmacychain.com  | BranchAdmin123!   | 3 (Lahore)     |
| User/Cashier  | user1@pharmacychain.com         | User123!          | 1 |

Log in via `POST /api/auth/login` with `{ "email": ..., "password": ... }` -
you get back a JWT. Send it as `Authorization: Bearer <token>` on every other
request.

## Folder structure

```
pharmacy-chain-system/
|-- app.js                 entry point
|-- config/db.js            Oracle connection pool
|-- middleware/              auth (JWT), role checks, login rate limiting
|-- utils/                   password hashing, JWT helpers, audit logger
|-- controllers/             business logic per feature
|-- routes/                  Express route definitions
|-- backup/backupService.js  backup/restore logic (requirement 2.4)
|-- database/                the schema.sql
|-- seed/seed.js             dummy data for 3 branches
|-- attack-system/           Section 3 attacking scripts + own README
```

## API overview (all under `/api`, JWT required except login)

| Area | Routes |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/register` (Super Admin creates Branch Admins; Branch Admin creates Users for own branch) |
| Branches | `GET /branches`, `POST /branches` (Super Admin only) |
| Users | `GET /users` (own branch, or all for Super Admin) |
| Medicines | `GET /medicines`, `POST /medicines` |
| Suppliers | `GET /suppliers`, `POST /suppliers` |
| Customers | `GET /customers`, `POST /customers` |
| Stock | `GET /stock` (own branch only, unless Super Admin), `POST /stock` |
| Purchase Orders | `GET /purchase-orders`, `POST /purchase-orders`, `POST /purchase-orders/:id/receive` |
| Sales | `GET /sales`, `POST /sales` |
| Stock Transfers (Module 1) | `GET /stock-transfers`, `POST /stock-transfers`, `POST /stock-transfers/:id/approve` |
| Finance (Module 2) | `GET /finance`, `GET /finance/summary`, `POST /finance` |
| Audit Logs | `GET /audit-logs` (Super Admin only, read-only - no edit/delete route exists) |
| Backup | `POST /backup/run`, `GET /backup`, `POST /backup/restore/:backupName` (Super Admin only) |

## Security checklist mapped to the rubric

- **Branch isolation**: branch-owned records (users, customers, stock, purchase
  orders, sales, finance and transfer visibility) are scoped server-side using
  the signed JWT branch ID. Branch Admins cannot select another branch by
  changing request-body values. Medicines and suppliers are chain-wide catalogs.
- **SQL injection**: every single query in every controller uses Oracle bind
  variables (`:paramName`), never string concatenation.
- **Passwords**: hashed with bcrypt (10 salt rounds), never stored or
  returned in plaintext.
- **Login lockout**: `users.failed_attempts` / `locked_until` columns +
  `authController.login` lock an account for 15 minutes after 5 wrong
  attempts; `express-rate-limit` adds a second layer.
- **Backups**: `POST /backup/run` = your "Backup Now" button; `node-cron`
  in `app.js` also runs one automatically every day at 2 AM; both are logged
  to the `backups` table and to `audit_logs`.
- **Logs**: every login (success/fail), create, transfer, backup and restore
  writes to `audit_logs` with user, branch, action, timestamp and IP; there
  is no update/delete route for this table anywhere in the project.

## API row format
All Oracle SELECT results are configured as object rows and normalized to lower-case
snake_case JSON keys. Do not destructure `result.rows[n]` as an array.

## Security test scripts
Run only against a disposable local database with dummy records. Set `TOKEN_BRANCH_A`
and `TEST_TOKEN` to valid lab JWTs before running the cross-branch and XSS checks.
The XSS script is a basic API probe, not proof that a React UI is safe; React must
render untrusted values normally and must not use `dangerouslySetInnerHTML`.

## Local testing
Run `npm test` for the automated utility tests. The bcrypt test requires a
working platform-native bcrypt installation. Oracle-backed endpoint tests,
branch-isolation tests, backup/restore tests and attack scripts must be run
against your own disposable Oracle XE 21c database; they cannot be verified
without a reachable Oracle instance and your actual schema/data.

On Windows PowerShell, set lab tokens before running attack probes:
```powershell
$env:TOKEN_BRANCH_A = "PASTE_BRANCH_A_JWT"
$env:TEST_TOKEN = "PASTE_VALID_LAB_JWT"
node .\attack-system\crossBranchTest.js
node .\attack-system\xssTest.js
```
Run the brute-force script only against a disposable test user/database:
```powershell
$env:TARGET_EMAIL = "user1@pharmacychain.com"
node .\attack-system\bruteForceTest.js
```

## Still to do yourself
- Build the frontend (plain HTML/EJS/React - your choice, not required by
  the rubric but useful for the demo).
- Write the two attack/defense reports after running `attack-system/`.
- Take screenshots of each module for the report.
- Export the DB structure + dummy data as part of your submission zip.
