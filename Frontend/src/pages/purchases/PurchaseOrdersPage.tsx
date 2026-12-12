import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { StatCard } from '../../components/common/StatCard';
import { StatusAlert } from '../../components/common/StatusAlert';
import { useAuth } from '../../context/AuthContext';
import { extractApiError } from '../../services/api';
import { pharmacyService } from '../../services/pharmacyService';
import type { Branch, Medicine, PurchaseOrder, Supplier } from '../../types/api';
import { formatCurrency, formatDateTime, formatNumber } from '../../utils/formatters';

interface DraftPOItem {
  medicine_id: string;
  quantity: string;
  unit_cost: string;
}

const PAGE_SIZE = 10;

export const PurchaseOrdersPage: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [confirmReceivePO, setConfirmReceivePO] = useState<PurchaseOrder | null>(null);
  const [receiving, setReceiving] = useState(false);

  const [supplierId, setSupplierId] = useState('');
  const [branchId, setBranchId] = useState(user?.branch_id ? String(user.branch_id) : '');
  const [items, setItems] = useState<DraftPOItem[]>([{ medicine_id: '', quantity: '10', unit_cost: '' }]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [poList, supList, branchList, medList] = await Promise.all([
        pharmacyService.getPurchaseOrders(),
        pharmacyService.getSuppliers(),
        pharmacyService.getBranches(),
        pharmacyService.getMedicines(),
      ]);

      const scopedPOs =
        !isSuperAdmin && user?.branch_id
          ? poList.filter((po) => Number(po.branch_id) === Number(user.branch_id))
          : poList;

      setOrders(scopedPOs);
      setSuppliers(supList);
      setBranches(branchList);
      setMedicines(medList);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load purchase orders.'));
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, user?.branch_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const supplierMap = useMemo(() => {
    const map = new Map<number, string>();
    suppliers.forEach((s) => map.set(Number(s.id), s.name));
    return map;
  }, [suppliers]);

  const branchMap = useMemo(() => {
    const map = new Map<number, string>();
    branches.forEach((b) => map.set(Number(b.id), b.name));
    return map;
  }, [branches]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((po) => {
      const status = String(po.status || '').toUpperCase();
      const matchesStatus = statusFilter === 'ALL' || status === statusFilter;
      const supName = (po.supplier_name || supplierMap.get(Number(po.supplier_id)) || '').toLowerCase();
      const matchesSearch = !q || String(po.id).includes(q) || supName.includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [orders, search, statusFilter, supplierMap]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const draftTotal = useMemo(
    () =>
      items.reduce((sum, line) => {
        const qty = Number(line.quantity || 0);
        const cost = Number(line.unit_cost || 0);
        if (Number.isNaN(qty) || Number.isNaN(cost)) return sum;
        return sum + qty * cost;
      }, 0),
    [items]
  );

  const openCreateModal = () => {
    setFormError(null);
    setSupplierId(suppliers[0] ? String(suppliers[0].id) : '');
    setBranchId(
      isSuperAdmin
        ? branches[0]
          ? String(branches[0].id)
          : ''
        : user?.branch_id
        ? String(user.branch_id)
        : ''
    );
    setItems([
      {
        medicine_id: medicines[0] ? String(medicines[0].id) : '',
        quantity: '20',
        unit_cost: medicines[0] ? String(medicines[0].unit_price) : '',
      },
    ]);
    setCreateOpen(true);
  };

  const addDraftLine = () => {
    setItems((prev) => [
      ...prev,
      {
        medicine_id: medicines[0] ? String(medicines[0].id) : '',
        quantity: '10',
        unit_cost: medicines[0] ? String(medicines[0].unit_price) : '',
      },
    ]);
  };

  const updateDraftLine = (index: number, patch: Partial<DraftPOItem>) => {
    setItems((prev) => prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)));
  };

  const removeDraftLine = (index: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const handleCreatePO = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const targetBranch = isSuperAdmin ? Number(branchId) : Number(user?.branch_id);
    if (!supplierId || !targetBranch) {
      setFormError('Supplier and destination branch are required.');
      return;
    }

    const parsedItems = items.map((line) => ({
      medicine_id: Number(line.medicine_id),
      quantity: Number(line.quantity),
      unit_cost: Number(line.unit_cost),
    }));

    const invalid = parsedItems.some(
      (i) =>
        !i.medicine_id ||
        Number.isNaN(i.quantity) ||
        i.quantity <= 0 ||
        Number.isNaN(i.unit_cost) ||
        i.unit_cost <= 0
    );

    if (invalid) {
      setFormError('Every line item requires a medicine, positive quantity, and positive unit cost.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await pharmacyService.createPurchaseOrder({
        supplier_id: Number(supplierId),
        branch_id: targetBranch,
        items: parsedItems,
      });
      setSuccessMessage(`Purchase Order #${res.id} created (status: PENDING).`);
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to create purchase order.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReceivePO = async () => {
    if (!confirmReceivePO) return;
    if (!isSuperAdmin && Number(confirmReceivePO.branch_id) !== Number(user?.branch_id)) {
      setError('You can only receive purchase orders assigned to your own branch.');
      setConfirmReceivePO(null);
      return;
    }

    setReceiving(true);
    setError(null);
    try {
      const res = await pharmacyService.receivePurchaseOrder(confirmReceivePO.id);
      setSuccessMessage(res.message || `Purchase Order #${confirmReceivePO.id} received and stock updated.`);
      setConfirmReceivePO(null);
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to receive purchase order.'));
      setConfirmReceivePO(null);
    } finally {
      setReceiving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Purchase Orders</h1>
          <p className="mt-1 text-sm text-slate-500">
            Supplier procurement and stock receiving via PURCHASE_ORDERS and PURCHASE_ORDER_ITEMS.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Create Purchase Order</span>
        </button>
      </div>

      {successMessage && <StatusAlert variant="success" message={successMessage} />}
      {error && <StatusAlert variant="error" title="Purchase order error" message={error} onRetry={loadData} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Orders" value={formatNumber(orders.length)} />
        <StatCard
          label="Pending Receiving"
          value={formatNumber(orders.filter((o) => String(o.status).toUpperCase() === 'PENDING').length)}
          tone="amber"
        />
        <StatCard
          label="Received Orders"
          value={formatNumber(orders.filter((o) => String(o.status).toUpperCase() === 'RECEIVED').length)}
          tone="teal"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PO ID or supplier..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="RECEIVED">RECEIVED</option>
          </select>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No purchase orders found"
              description="Create a purchase order from a supplier to replenish branch stock."
              actionLabel="Create Purchase Order"
              onAction={openCreateModal}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">PO ID</th>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((po) => {
                    const isPending = String(po.status || '').toUpperCase() === 'PENDING';
                    return (
                      <tr key={po.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                          #{po.id}
                        </td>
                        <td className="px-4 py-3 text-slate-800">
                          {po.supplier_name || supplierMap.get(Number(po.supplier_id)) || `Supplier #${po.supplier_id}`}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {po.branch_name || branchMap.get(Number(po.branch_id)) || `Branch #${po.branch_id}`}
                        </td>
                        <td
                          className={`px-4 py-3 text-xs font-semibold ${
                            isPending ? 'text-amber-700' : 'text-teal-700'
                          }`}
                        >
                          {po.status}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                          {po.total_amount !== undefined ? formatCurrency(po.total_amount) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedPO(po)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>View</span>
                            </button>
                            {isPending && (
                              <button
                                type="button"
                                onClick={() => setConfirmReceivePO(po)}
                                className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Receive</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              totalItems={filtered.length}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      <Modal
        open={createOpen}
        title="Create Purchase Order"
        subtitle="Submits PO header and line items to POST /api/purchase-orders"
        onClose={() => setCreateOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        {formError && <div className="mb-4"><StatusAlert variant="error" message={formError} /></div>}
        <form onSubmit={handleCreatePO} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="po-supplier" className="mb-1 block text-sm font-medium text-slate-700">
                Supplier
              </label>
              <select
                id="po-supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="po-branch" className="mb-1 block text-sm font-medium text-slate-700">
                Destination Branch
              </label>
              {isSuperAdmin ? (
                <select
                  id="po-branch"
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="po-branch"
                  type="text"
                  disabled
                  value={`Branch #${user?.branch_id}`}
                  className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                />
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Order Items</span>
              <button
                type="button"
                onClick={addDraftLine}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                + Add medicine row
              </button>
            </div>

            {items.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 items-center gap-2">
                <select
                  value={line.medicine_id}
                  onChange={(e) => updateDraftLine(idx, { medicine_id: e.target.value })}
                  aria-label={`Medicine item ${idx + 1}`}
                  className="col-span-5 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                >
                  {medicines.map((m) => (
                    <option key={m.id} value={String(m.id)}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  value={line.quantity}
                  onChange={(e) => updateDraftLine(idx, { quantity: e.target.value })}
                  placeholder="Qty"
                  aria-label={`Quantity ${idx + 1}`}
                  className="col-span-3 rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
                />
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={line.unit_cost}
                  onChange={(e) => updateDraftLine(idx, { unit_cost: e.target.value })}
                  placeholder="Unit cost"
                  aria-label={`Unit cost ${idx + 1}`}
                  className="col-span-3 rounded-lg border border-slate-300 px-2.5 py-2 text-xs tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => removeDraftLine(idx)}
                  disabled={items.length <= 1}
                  className="col-span-1 flex justify-center rounded p-1.5 text-slate-400 hover:text-red-700 disabled:opacity-40"
                  aria-label="Remove item row"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-sm">
            <span className="font-medium text-slate-600">Estimated Order Total</span>
            <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
              {formatCurrency(draftTotal)}
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Order'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedPO)}
        title={selectedPO ? `Purchase Order #${selectedPO.id}` : 'Purchase Order'}
        onClose={() => setSelectedPO(null)}
      >
        {selectedPO && (
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Supplier</dt>
              <dd className="font-medium text-slate-900">
                {selectedPO.supplier_name || supplierMap.get(Number(selectedPO.supplier_id)) || `#${selectedPO.supplier_id}`}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Branch</dt>
              <dd className="text-slate-900">
                {selectedPO.branch_name || branchMap.get(Number(selectedPO.branch_id)) || `#${selectedPO.branch_id}`}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Status</dt>
              <dd className="font-semibold text-slate-900">{selectedPO.status}</dd>
            </div>
            {selectedPO.total_amount !== undefined && (
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Total Amount</dt>
                <dd className="font-mono font-semibold text-teal-700">
                  {formatCurrency(selectedPO.total_amount)}
                </dd>
              </div>
            )}
            {selectedPO.created_at && (
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Created At</dt>
                <dd className="text-slate-700 tabular-nums">{formatDateTime(selectedPO.created_at)}</dd>
              </div>
            )}
          </dl>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmReceivePO)}
        title="Confirm Purchase Order Receipt"
        message={
          confirmReceivePO
            ? `Receiving Purchase Order #${confirmReceivePO.id} will add all ordered items into branch stock and mark the order RECEIVED. Continue?`
            : ''
        }
        confirmLabel="Mark as Received"
        loading={receiving}
        onConfirm={handleReceivePO}
        onCancel={() => setConfirmReceivePO(null)}
      />
    </div>
  );
};
