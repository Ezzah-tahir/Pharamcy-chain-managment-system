import { api } from './api';
import { normalizeRecord, unwrapList } from '../utils/formatters';
import type {
  AuditLog,
  BackupEntry,
  Branch,
  Customer,
  FinanceRecord,
  FinanceSummaryItem,
  Medicine,
  PurchaseOrder,
  SaleRecord,
  StockItem,
  StockTransfer,
  Supplier,
  UserRecord,
} from '../types/api';

export interface CreateBranchPayload {
  name: string;
  city: string;
  phone: string;
}

export interface CreateMedicinePayload {
  name: string;
  category: string;
  unit_price: number;
  requires_prescription: boolean;
}

export interface CreateSupplierPayload {
  name: string;
  contact: string;
}

export interface CreateCustomerPayload {
  name: string;
  phone: string;
  branch_id: number;
}

export interface AddStockPayload {
  medicine_id: number;
  quantity: number;
  batch_no: string;
  expiry_date: string;
  branch_id: number;
}

export interface CreatePurchaseOrderPayload {
  supplier_id: number;
  branch_id: number;
  items: Array<{
    medicine_id: number;
    quantity: number;
    unit_cost: number;
  }>;
}

export interface CreateSalePayload {
  customer_id: number | null;
  items: Array<{
    medicine_id: number;
    quantity: number;
    unit_price: number;
  }>;
}

export interface CreateStockTransferPayload {
  to_branch_id: number;
  medicine_id: number;
  quantity: number;
}

export interface CreateFinancePayload {
  category: string;
  amount: number;
  description: string;
  branch_id: number;
}

export const pharmacyService = {
  async getBranches(): Promise<Branch[]> {
    const { data } = await api.get('/api/branches');
    return unwrapList<Branch>(data, ['branches']);
  },

  async createBranch(payload: CreateBranchPayload): Promise<{ success: boolean; id: number }> {
    const { data } = await api.post('/api/branches', payload);
    return normalizeRecord<{ success: boolean; id: number }>(data);
  },

  async getUsers(): Promise<UserRecord[]> {
    const { data } = await api.get('/api/users');
    return unwrapList<UserRecord>(data, ['users']);
  },

  async getMedicines(): Promise<Medicine[]> {
    const { data } = await api.get('/api/medicines');
    return unwrapList<Medicine>(data, ['medicines']);
  },

  async createMedicine(payload: CreateMedicinePayload): Promise<{ success: boolean; id: number }> {
    const { data } = await api.post('/api/medicines', payload);
    return normalizeRecord<{ success: boolean; id: number }>(data);
  },

  async getSuppliers(): Promise<Supplier[]> {
    const { data } = await api.get('/api/suppliers');
    return unwrapList<Supplier>(data, ['suppliers']);
  },

  async createSupplier(payload: CreateSupplierPayload): Promise<{ success: boolean; id: number }> {
    const { data } = await api.post('/api/suppliers', payload);
    return normalizeRecord<{ success: boolean; id: number }>(data);
  },

  async getCustomers(): Promise<Customer[]> {
    const { data } = await api.get('/api/customers');
    return unwrapList<Customer>(data, ['customers']);
  },

  async createCustomer(payload: CreateCustomerPayload): Promise<{ success: boolean; id: number }> {
    const { data } = await api.post('/api/customers', payload);
    return normalizeRecord<{ success: boolean; id: number }>(data);
  },

  async getStock(): Promise<StockItem[]> {
    const { data } = await api.get('/api/stock');
    return unwrapList<StockItem>(data, ['stock', 'inventory']);
  },

  async addStock(payload: AddStockPayload): Promise<{ success: boolean; id: number }> {
    const { data } = await api.post('/api/stock', payload);
    return normalizeRecord<{ success: boolean; id: number }>(data);
  },

  async getPurchaseOrders(): Promise<PurchaseOrder[]> {
    const { data } = await api.get('/api/purchase-orders');
    return unwrapList<PurchaseOrder>(data, ['purchaseOrders', 'purchase_orders', 'orders']);
  },

  async createPurchaseOrder(
    payload: CreatePurchaseOrderPayload
  ): Promise<{ success: boolean; id: number }> {
    const { data } = await api.post('/api/purchase-orders', payload);
    return normalizeRecord<{ success: boolean; id: number }>(data);
  },

  async receivePurchaseOrder(id: number): Promise<{ success: boolean; message?: string }> {
    const { data } = await api.post(`/api/purchase-orders/${id}/receive`);
    return normalizeRecord<{ success: boolean; message?: string }>(data);
  },

  async getSales(): Promise<SaleRecord[]> {
    const { data } = await api.get('/api/sales');
    return unwrapList<SaleRecord>(data, ['sales']);
  },

  async createSale(
    payload: CreateSalePayload
  ): Promise<{ success: boolean; sale_id: number; total_amount: number }> {
    const { data } = await api.post('/api/sales', payload);
    return normalizeRecord<{ success: boolean; sale_id: number; total_amount: number }>(data);
  },

  async getStockTransfers(): Promise<StockTransfer[]> {
    const { data } = await api.get('/api/stock-transfers');
    return unwrapList<StockTransfer>(data, ['transfers', 'stockTransfers', 'stock_transfers']);
  },

  async createStockTransfer(
    payload: CreateStockTransferPayload
  ): Promise<{ success: boolean; id: number }> {
    const { data } = await api.post('/api/stock-transfers', payload);
    return normalizeRecord<{ success: boolean; id: number }>(data);
  },

  async approveStockTransfer(id: number): Promise<{ success: boolean; message?: string }> {
    const { data } = await api.post(`/api/stock-transfers/${id}/approve`);
    return normalizeRecord<{ success: boolean; message?: string }>(data);
  },

  async getFinanceRecords(): Promise<FinanceRecord[]> {
    const { data } = await api.get('/api/finance');
    return unwrapList<FinanceRecord>(data, ['records', 'finance']);
  },

  async getFinanceSummary(): Promise<FinanceSummaryItem[]> {
    const { data } = await api.get('/api/finance/summary');
    return unwrapList<FinanceSummaryItem>(data, ['summary']);
  },

  async createFinanceRecord(
    payload: CreateFinancePayload
  ): Promise<{ success: boolean; id: number }> {
    const { data } = await api.post('/api/finance', payload);
    return normalizeRecord<{ success: boolean; id: number }>(data);
  },

  async getAuditLogs(): Promise<AuditLog[]> {
    const { data } = await api.get('/api/audit-logs');
    return unwrapList<AuditLog>(data, ['logs', 'auditLogs', 'audit_logs']);
  },

  async getBackups(): Promise<BackupEntry[]> {
    const { data } = await api.get('/api/backup');
    const rawList: unknown[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.backups)
      ? data.backups
      : [];

    return rawList.map((item) => {
      if (typeof item === 'string') {
        return { name: item, status: 'AVAILABLE' };
      }
      const normalized = normalizeRecord<Record<string, unknown>>(item);
      return {
        name: String(normalized.name || normalized.backup_name || normalized.folder || ''),
        created_at: normalized.created_at
          ? String(normalized.created_at)
          : normalized.backup_date
          ? String(normalized.backup_date)
          : undefined,
        location: normalized.location ? String(normalized.location) : undefined,
        status: normalized.status ? String(normalized.status) : 'AVAILABLE',
      };
    });
  },

  async runBackup(): Promise<{ success: boolean; location?: string; message?: string }> {
    const { data } = await api.post('/api/backup/run');
    return normalizeRecord<{ success: boolean; location?: string; message?: string }>(data);
  },

  async restoreBackup(backupName: string): Promise<{ success: boolean; message?: string }> {
    const safeName = encodeURIComponent(backupName);
    const { data } = await api.post(`/api/backup/restore/${safeName}`);
    return normalizeRecord<{ success: boolean; message?: string }>(data);
  },
};
