# Pharmacy Chain Management System
### Enterprise Systems Semester Project — 20 Marks

## 1. Project Overview

The **Pharmacy Chain Management System (PCMS)** is a secure, centralized, multi-branch Enterprise Information System developed to manage the operations of a pharmacy chain through a single integrated platform.

Unlike a traditional single-pharmacy application, this system supports multiple pharmacy branches connected to a shared central Oracle database. It provides centralized administration, branch-level data isolation, role-based access control, and integrated business operations.

The system enables the Super Admin to manage the entire pharmacy chain, while Branch Admins manage their respective branches and Cashiers perform day-to-day pharmacy operations.

All major business modules are integrated through a common backend and centralized database, ensuring consistent data management and coordinated operations across branches.

### Key Enterprise Features

- Centralized management of multiple pharmacy branches.
- Shared Oracle database with branch-level data isolation.
- Role-Based Access Control (RBAC).
- Secure authentication using JWT.
- Password hashing using bcrypt.
- Integrated pharmacy business modules.
- Inter-branch stock transfer management.
- Centralized finance and operational monitoring.
- Immutable audit logging.
- Manual and automatic database backups.
- Backup restoration functionality.
- Security testing against brute-force, SQL injection, cross-branch access, and XSS-related input handling.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express.js |
| Database | Oracle Database XE 21c |
| Database Driver | node-oracledb (Thin Mode) |
| Authentication | JSON Web Tokens (JWT) |
| Password Security | bcrypt |
| Security Middleware | Helmet, express-rate-limit |
| Automated Backup | node-cron |
| API Communication | REST APIs |
| Development Environment | Visual Studio Code, Oracle SQL Developer |

## 3. Enterprise System Architecture

The system follows a centralized multi-tier architecture.

1. **Presentation Layer:** React-based frontend provides role-specific dashboards and interfaces for all users.
2. **Application Layer:** Node.js and Express.js handle API requests, authentication, authorization, validation, and business logic.
3. **Database Layer:** Oracle XE 21c stores centralized enterprise data, including branch, user, medicine, inventory, sales, finance, and operational records.
4. **Security Layer:** JWT authentication, role-based authorization, password hashing, parameterized SQL queries, login lockout, and audit logging protect system operations.
5. **Backup Layer:** Manual and scheduled backup services maintain separate backup files and support restoration.

### Multi-Branch Enterprise Model

The application supports a centralized pharmacy chain with multiple geographically distributed branches.

- Super Admin has authorized chain-wide administrative access.
- Each Branch Admin is associated with a specific branch.
- Each Cashier is assigned to a particular branch.
- Branch-specific transactions and records are associated with their respective `branch_id`.
- Backend authorization ensures that Branch Admins and Cashiers cannot access unauthorized branch records.
- Medicines and suppliers are maintained as chain-wide catalogs.

This architecture provides centralized control while maintaining operational independence and data isolation between branches.

## 4. User Roles and Access Control

The system implements three user roles.

| Role | Responsibilities |
|---|---|
| SUPER_ADMIN | Centralized administration, branch creation, user administration, chain-wide monitoring, finance, audit logs, and backup/restore. |
| BRANCH_ADMIN | Branch-level user management, operational management, inventory, procurement, sales, and branch-related financial operations. |
| USER (Cashier) | Dashboard, medicine management, inventory management, customer management, sales and POS billing, and personal profile. |

All protected API endpoints use authentication middleware and role-based authorization.

## 5. Integrated System Modules

The application contains the following integrated modules:

| # | Module | Purpose |
|---|---|---|
| 1 | Dashboard | Provides an overview of pharmacy operations and relevant business information. |
| 2 | Branch Management | Creates and manages pharmacy branches centrally. |
| 3 | User Management | Creates and manages users with role and branch assignments. |
| 4 | Medicine Management | Maintains the centralized medicine catalog and pricing information. |
| 5 | Supplier Management | Maintains supplier information for procurement operations. |
| 6 | Customer Management | Maintains customer information for pharmacy transactions. |
| 7 | Inventory Management | Tracks branch-level medicine quantities, batches, and expiry dates. |
| 8 | Purchase Order Management | Manages supplier purchase orders and receiving operations. |
| 9 | Sales & POS Billing | Processes customer purchases and generates sales records and invoices. |
| 10 | Stock Transfer Management | Coordinates medicine transfers between pharmacy branches. |
| 11 | Finance Management | Records and monitors branch-related financial activities and expenses. |
| 12 | Audit Logs | Maintains traceable records of important system activities. |
| 13 | Backup & Restore | Supports manual backups, scheduled backups, and restoration. |

### Module Integration and Business Workflow

The modules operate as parts of one connected enterprise system rather than independent applications.

- Medicine Management supplies the medicine catalog used by inventory, purchase orders, and sales.
- Supplier Management supports Purchase Order Management.
- Receiving a purchase order updates the relevant branch inventory.
- Inventory Management provides stock information for POS billing and stock transfers.
- Sales & POS Billing records transactions against the appropriate branch and cashier.
- Stock Transfer Management coordinates stock movement between branches.
- Finance Management records financial activities.
- Audit Logs maintain accountability for important operations across the application.
- Backup & Restore protects the centralized database records and supports recovery.

This integration reduces duplicate data entry and maintains consistency across business operations.

## 6. Database Design

The system uses Oracle Database XE 21c as its centralized relational database.

The database schema contains 14 core tables:

1. `BRANCHES`
2. `USERS`
3. `MEDICINES`
4. `SUPPLIERS`
5. `CUSTOMERS`
6. `STOCK`
7. `PURCHASE_ORDERS`
8. `PURCHASE_ORDER_ITEMS`
9. `SALES`
10. `SALE_ITEMS`
11. `STOCK_TRANSFERS`
12. `FINANCE_RECORDS`
13. `AUDIT_LOGS`
14. `BACKUPS`

### Database Design Highlights

- Primary keys uniquely identify records.
- Foreign keys maintain referential integrity.
- Identity columns generate record IDs.
- Branch-related records use `branch_id` to establish branch ownership.
- Purchase orders and sales use separate item-detail tables to support multiple medicines per transaction.
- Audit and backup records maintain operational traceability.

The `CUSTOMERS` table was extended with a `branch_id` column and a foreign key referencing `BRANCHES`, supporting branch ownership of customer records.

## 7. Security Implementation

Security is an essential part of the system design.

### 7.1 Authentication and Authorization

- JWT-based authentication.
- Protected API endpoints.
- Role-based authorization.
- Server-side branch ownership validation.

### 7.2 Password Security

- Passwords are hashed using bcrypt.
- Password hashes are stored instead of plaintext passwords.
- Passwords are not returned in API responses.

### 7.3 SQL Injection Protection

- Oracle bind variables are used for SQL query parameters.
- User input is not directly concatenated into SQL statements.
- Login and other protected operations are validated on the backend.

### 7.4 Brute-Force Protection

- Account lockout after five unsuccessful login attempts.
- Temporary account lockout for 15 minutes.
- Additional login rate limiting.

### 7.5 Branch Isolation

- Branch Admins and Cashiers are restricted to their assigned branches.
- Branch authorization is enforced on the backend.
- Frontend filters are not treated as security controls.
- Super Admin has authorized chain-wide access.

### 7.6 XSS Protection

- Security middleware and input-handling controls are implemented.
- React renders untrusted values as text rather than injecting raw HTML.
- API-level XSS probes are included in security testing.

## 8. Backup and Restore

The system provides two backup mechanisms.

**Manual Backup**
- Super Admin can initiate a backup through the Backup Now functionality.
- Backup files are stored separately from the database.
- Backup operations are recorded.

**Automatic Backup**
- A scheduled backup runs daily at 2:00 AM using node-cron.
- Backup records are maintained in the `BACKUPS` table.

**Restore**
- Super Admin can select an available backup and initiate restoration.
- Restoration supports recovery of previously backed-up database records.
- Backup and restore activities are included in operational logging.

## 9. Audit Logging

The Audit Logs module maintains traceability of important system operations.

Audit records include:

- User ID.
- Branch ID.
- Action performed.
- Related table name.
- Record ID.
- Date and timestamp.
- IP address.

The audit log interface is read-only. No normal application route is provided to edit or delete audit records.

## 10. Security Attack Testing

Security testing was performed against the local system using dummy records and a controlled testing environment.

The testing covers the following areas:

| Attack/Test | Testing Objective |
|---|---|
| Brute Force Attack | Verify that repeated unsuccessful login attempts trigger temporary account lockout. |
| SQL Injection | Verify that malicious SQL input cannot bypass authentication or manipulate database queries. |
| Cross-Branch Access Testing | Verify that users cannot retrieve unauthorized records belonging to another branch. |
| XSS Input Testing | Check how the application handles potentially malicious input through API requests. |

### Defense Mechanisms

The system uses:

- Login lockout and rate limiting.
- Parameterized Oracle queries.
- JWT authentication.
- Server-side role and branch authorization.
- Secure password hashing.
- Secure frontend rendering practices.

Attack testing and defensive testing results are documented in the project's security testing reports.

## 11. API Overview

All APIs are available under the `/api` prefix.

| Area | Main Endpoints |
|---|---|
| Authentication | `/auth/login`, `/auth/register` |
| Branches | `/branches` |
| Users | `/users` |
| Medicines | `/medicines` |
| Suppliers | `/suppliers` |
| Customers | `/customers` |
| Stock | `/stock` |
| Purchase Orders | `/purchase-orders` |
| Sales | `/sales` |
| Stock Transfers | `/stock-transfers` |
| Finance | `/finance`, `/finance/summary` |
| Audit Logs | `/audit-logs` |
| Backup | `/backup/run`, `/backup`, `/backup/restore/:backupName` |

Except for login, protected API endpoints require a valid JWT.

## 12. Project Folder Structure

```text
pharmacy-chain-system/
│
├── Backend/
│   ├── app.js
│   ├── config/
│   ├── middleware/
│   ├── utils/
│   ├── controllers/
│   ├── routes/
│   ├── backup/
│   ├── database/
│   ├── seed/
│   ├── attack-system/
│   ├── package.json
│   └── .env.example
│
├── Frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.ts
│
├── README.md
└── Project Documentation/
```

*Note: The folder structure above represents the logical organization. Actual directory names may differ slightly in the submitted project.*

## 13. Installation and Setup

### Prerequisites

- Node.js and npm.
- Oracle Database XE 21c.
- Oracle SQL Developer.
- Visual Studio Code or another code editor.

### Step 1: Configure Oracle Database

1. Start Oracle Database XE.
2. Open Oracle SQL Developer.
3. Connect using the `PHARMACY_APP` schema.
4. Execute the database schema script located in:

```text
Backend/database/pharmacy_chain_schema.sql
```

For an existing database created from the previous schema version, execute the customer branch migration once:

```text
Backend/database/migrations/001_customer_branch_scope.sql
```

### Step 2: Configure Backend

Open the Backend folder:

```powershell
cd Backend
```

Install dependencies:

```powershell
npm install
```

Create the environment file:

```powershell
Copy-Item .env.example .env
```

Update `.env` with the Oracle connection details and a unique JWT secret of at least 32 characters.

Example connection string:

```text
localhost:1521/XEPDB1
```

Never upload the actual `.env` file or database credentials to GitHub.

### Step 3: Seed Demo Data

Run:

```powershell
npm run seed
```

The seed script inserts missing demonstration records while preserving existing users and their password hashes.

### Step 4: Start Backend

```powershell
npm start
```

Verify the backend and database connection:

```text
http://localhost:3000/api/test-db
```

### Step 5: Start Frontend

Open a second terminal:

```powershell
cd Frontend
npm install
npm run dev
```

Open the frontend:

```text
http://localhost:5173
```

## 14. Demo Login Credentials

The following credentials apply to accounts created by the seed script. Existing account passwords are not automatically reset by the seed process.

| Role | Email | Password | Branch |
|---|---|---|---|
| Super Admin | superadmin@pharmacychain.com | SuperAdmin123! | All branches |
| Branch Admin | branchadmin1@pharmacychain.com | BranchAdmin123! | 1 — Rawalpindi |
| Branch Admin | branchadmin2@pharmacychain.com | BranchAdmin123! | 2 — Islamabad |
| Branch Admin | branchadmin3@pharmacychain.com | BranchAdmin123! | 3 — Lahore |
| User/Cashier | user1@pharmacychain.com | User123! | 1 — Rawalpindi |

These are demonstration credentials. Change or disable them before any production deployment.

## 15. Testing and Verification

The project includes functional, database, security, and recovery testing.

Testing activities cover:

- Authentication and role-specific access.
- Branch creation and user assignment.
- Branch-level data isolation.
- Medicine and supplier management.
- Customer and inventory management.
- Purchase order creation and receiving.
- Sales and POS billing.
- Inter-branch stock transfers.
- Finance operations.
- Audit log generation.
- Manual and automatic backup.
- Backup restoration.
- Security attack and defense testing.

Automated utility tests can be executed using:

```powershell
npm test
```

Oracle-backed integration and security tests require a running Oracle XE database and valid dummy test accounts.

## 16. Security Testing Scripts

The project includes scripts in:

```text
Backend/attack-system/
```

For cross-branch and XSS testing, configure valid laboratory JWT tokens in PowerShell:

```powershell
$env:TOKEN_BRANCH_A = "PASTE_BRANCH_A_JWT"
$env:TEST_TOKEN = "PASTE_VALID_LAB_JWT"

node .\attack-system\crossBranchTest.js
node .\attack-system\xssTest.js
```

For brute-force testing, use a disposable test account:

```powershell
$env:TARGET_EMAIL = "user1@pharmacychain.com"

node .\attack-system\bruteForceTest.js
```

Run these scripts only against the project's local test environment and dummy data.

## 17. Demonstration Workflow

The following sequence demonstrates the system as an integrated enterprise application:

1. Log in as Super Admin.
2. Create a new pharmacy branch.
3. Assign a Branch Admin to the branch.
4. Log in as Branch Admin.
5. Create a Cashier account for the assigned branch.
6. Demonstrate branch-specific data access.
7. Add and manage medicines and suppliers.
8. Add customers and inventory records.
9. Create and receive a purchase order.
10. Perform a sale through POS billing.
11. Demonstrate stock transfer between branches.
12. Review finance records and dashboard information.
13. Inspect audit logs.
14. Perform a manual backup.
15. Demonstrate backup restoration.
16. Show the security testing results, including brute-force and SQL injection defenses.

This workflow demonstrates centralized administration, branch-level operations, integrated modules, security controls, and data recovery.

## 18. Project Completion Status

The Pharmacy Chain Management System has been developed as a complete multi-branch enterprise application with an integrated React frontend, Express backend, and Oracle database.

The implementation includes:

- Centralized multi-branch administration.
- Role-specific access and authorization.
- Integrated pharmacy management modules.
- Branch-level data isolation.
- Security mechanisms and attack testing.
- Audit logging.
- Manual and scheduled backup.
- Backup restoration.
- Project documentation and testing evidence.

The completed project demonstrates how a traditional single-pharmacy application can be extended into a centralized enterprise system capable of coordinating pharmacy operations across multiple branches.

## 19. Submission Contents

The final submission includes:

- Backend source code.
- Frontend source code.
- Oracle database schema and migration scripts.
- Seed and demonstration data scripts.
- Security attack-testing scripts.
- Attack and defense testing reports.
- Project report.
- System architecture and ER diagram.
- Module screenshots and testing evidence.
- README installation and execution instructions.

---

**Project:** Pharmacy Chain Management System  
**Course:** Enterprise Systems  
**Database:** Oracle Database XE 21c  
**Architecture:** Centralized Multi-Branch Enterprise System  
**Project Status:** Completed
**Author**: Ezza Tahir
