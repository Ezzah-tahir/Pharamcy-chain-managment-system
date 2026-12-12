import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { AuthProvider } from './context/AuthContext';
import { DashboardRouter } from './pages/DashboardRouter';
import { AuditLogsPage } from './pages/audit-logs/AuditLogsPage';
import { LoginPage } from './pages/auth/LoginPage';
import { BackupRestorePage } from './pages/backup/BackupRestorePage';
import { BranchesPage } from './pages/branches/BranchesPage';
import { CustomersPage } from './pages/customers/CustomersPage';
import { FinancePage } from './pages/finance/FinancePage';
import { InventoryPage } from './pages/inventory/InventoryPage';
import { MedicinesPage } from './pages/medicines/MedicinesPage';
import { PurchaseOrdersPage } from './pages/purchases/PurchaseOrdersPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { SalesPage } from './pages/sales/SalesPage';
import { SecurityPage } from './pages/security/SecurityPage';
import { SuppliersPage } from './pages/suppliers/SuppliersPage';
import { StockTransfersPage } from './pages/transfers/StockTransfersPage';
import { ProfilePage } from './pages/user/ProfilePage';
import { UsersPage } from './pages/users/UsersPage';
import { ProtectedRoute } from './routes/ProtectedRoute';

const UnauthorizedPage: React.FC = () => (
  <div className="rounded-xl border border-red-200 bg-white p-6">
    <h1 className="text-xl font-semibold text-slate-900">Access Restricted</h1>
    <p className="mt-2 text-sm text-slate-600">
      Your role does not have permission to access this module. Role permissions are also enforced on the Express backend.
    </p>
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardRouter />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />

              <Route path="/medicines" element={<MedicinesPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/sales" element={<SalesPage />} />

              <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BRANCH_ADMIN']} />}>
                <Route path="/users" element={<UsersPage />} />
                <Route path="/suppliers" element={<SuppliersPage />} />
                <Route path="/purchase-orders" element={<PurchaseOrdersPage />} />
                <Route path="/transfers" element={<StockTransfersPage />} />
                <Route path="/finance" element={<FinancePage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<ProfilePage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']} />}>
                <Route path="/branches" element={<BranchesPage />} />
                <Route path="/audit-logs" element={<AuditLogsPage />} />
                <Route path="/backup" element={<BackupRestorePage />} />
                <Route path="/security" element={<SecurityPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
