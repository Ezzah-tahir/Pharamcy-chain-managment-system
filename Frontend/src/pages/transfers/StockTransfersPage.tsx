import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Eye, Plus, Search } from 'lucide-react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { StatCard } from '../../components/common/StatCard';
import { StatusAlert } from '../../components/common/StatusAlert';
import { useAuth } from '../../context/AuthContext';
import { extractApiError } from '../../services/api';
import { pharmacyService } from '../../services/pharmacyService';
import type { Branch, Medicine, StockItem, StockTransfer } from '../../types/api';
import { formatDateTime, formatNumber } from '../../utils/formatters';

const PAGE_SIZE = 10;

export const StockTransfersPage: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [stock, setStock] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState<StockTransfer | null>(null);
  const [confirmApprove, setConfirmApprove] = useState<StockTransfer | null>(null);
  const [approving, setApproving] = useState(false);

  const [toBranchId, setToBranchId] = useState('');
  const [medicineId, setMedicineId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [transferList, branchList, medList, stockList] = await Promise.all([
        pharmacyService.getStockTransfers(),
        pharmacyService.getBranches(),
        pharmacyService.getMedicines(),
        pharmacyService.getStock(),
      ]);
      setTransfers(transferList);
      setBranches(branchList);
      setMedicines(medList);
      setStock(stockList);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load stock transfers.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const branchMap = useMemo(() => {
    const map = new Map<number, string>();
    branches.forEach((b) => map.set(Number(b.id), b.name));
    return map;
  }, [branches]);

  const medicineMap = useMemo(() => {
    const map = new Map<number, string>();
    medicines.forEach((m) => map.set(Number(m.id), m.name));
    return map;
  }, [medicines]);

  const sourceAvailableForMed = useMemo(() => {
    if (!medicineId) return 0;
    const mId = Number(medicineId);
    return stock
      .filter((s) => {
        if (Number(s.medicine_id) !== mId) return false;
        if (user?.branch_id) return Number(s.branch_id) === Number(user.branch_id);
        return true;
      })
      .reduce((sum, s) => sum + Number(s.quantity || 0), 0);
  }, [stock, medicineId, user?.branch_id]);

  const destinationBranches = useMemo(
    () =>
      branches.filter((b) =>
        user?.branch_id ? Number(b.id) !== Number(user.branch_id) : true
      ),
    [branches, user?.branch_id]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((t) => {
      const status = String(t.status || '').toUpperCase();
      const matchesStatus = statusFilter === 'ALL' || status === statusFilter;
      const medName = (t.medicine_name || medicineMap.get(Number(t.medicine_id)) || '').toLowerCase();
      const matchesSearch = !q || String(t.id).includes(q) || medName.includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [transfers, search, statusFilter, medicineMap]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const openCreateModal = () => {
    setFormError(null);
    setToBranchId(destinationBranches[0] ? String(destinationBranches[0].id) : '');
    setMedicineId(medicines[0] ? String(medicines[0].id) : '');
    setQuantity('');
    setCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedQty = Number(quantity);
    if (!toBranchId || !medicineId || Number.isNaN(parsedQty) || parsedQty <= 0) {
      setFormError('Destination branch, medicine, and positive transfer quantity are required.');
      return;
    }

    if (user?.branch_id && parsedQty > sourceAvailableForMed) {
      setFormError(
        `Insufficient stock in source Branch #${user.branch_id}. Available: ${sourceAvailableForMed} units.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await pharmacyService.createStockTransfer({
        to_branch_id: Number(toBranchId),
        medicine_id: Number(medicineId),
        quantity: parsedQty,
      });
      setSuccessMessage(`Stock transfer #${res.id} submitted (status: PENDING).`);
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to submit stock transfer request.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async () => {
    if (!confirmApprove) return;
    setApproving(true);
    setError(null);
    try {
      const sourceStockTotal = stock
        .filter(
          (s) =>
            Number(s.branch_id) === Number(confirmApprove.from_branch_id) &&
            Number(s.medicine_id) === Number(confirmApprove.medicine_id)
        )
        .reduce((sum, s) => sum + Number(s.quantity || 0), 0);

      if (isSuperAdmin && sourceStockTotal < Number(confirmApprove.quantity)) {
        setError(
          `Blocked approval: source Branch #${confirmApprove.from_branch_id} only has ${sourceStockTotal} units available (requested ${confirmApprove.quantity}).`
        );
        setConfirmApprove(null);
        setApproving(false);
        return;
      }

      const res = await pharmacyService.approveStockTransfer(confirmApprove.id);
      setSuccessMessage(res.message || `Transfer #${confirmApprove.id} completed.`);
      setConfirmApprove(null);
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Failed to approve stock transfer.'));
      setConfirmApprove(null);
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Stock Transfers</h1>
          <p className="mt-1 text-sm text-slate-500">
            Inter-branch inventory movement via STOCK_TRANSFERS (PENDING → COMPLETED).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Request Transfer</span>
        </button>
      </div>

      {successMessage && <StatusAlert variant="success" message={successMessage} />}
      {error && <StatusAlert variant="error" title="Transfer error" message={error} onRetry={loadData} />}

      <StatusAlert
        variant="warning"
        title="Backend Workflow Notes"
        message="Backend supports PENDING and COMPLETED statuses via POST /api/stock-transfers and POST /api/stock-transfers/:id/approve. Rejection endpoint is not present in the API."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Transfers" value={formatNumber(transfers.length)} />
        <StatCard
          label="Pending Approval"
          value={formatNumber(
            transfers.filter((t) => String(t.status).toUpperCase() === 'PENDING').length
          )}
          tone="amber"
        />
        <StatCard
          label="Completed"
          value={formatNumber(
            transfers.filter((t) => String(t.status).toUpperCase() === 'COMPLETED').length
          )}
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
              placeholder="Search transfer ID or medicine..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by transfer status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="COMPLETED">COMPLETED</option>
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
              title="No stock transfers found"
              description="Submit a transfer request to move stock between pharmacy branches."
              actionLabel="Request Transfer"
              onAction={openCreateModal}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Medicine</th>
                    <th className="px-4 py-3">From Branch</th>
                    <th className="px-4 py-3">To Branch</th>
                    <th className="px-4 py-3 text-right">Qty</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((t) => {
                    const isPending = String(t.status || '').toUpperCase() === 'PENDING';
                    return (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                          #{t.id}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {t.medicine_name || medicineMap.get(Number(t.medicine_id)) || `Medicine #${t.medicine_id}`}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {t.from_branch_name || branchMap.get(Number(t.from_branch_id)) || `Branch #${t.from_branch_id}`}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {t.to_branch_name || branchMap.get(Number(t.to_branch_id)) || `Branch #${t.to_branch_id}`}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {formatNumber(t.quantity)}
                        </td>
                        <td
                          className={`px-4 py-3 text-xs font-semibold ${
                            isPending ? 'text-amber-700' : 'text-teal-700'
                          }`}
                        >
                          {t.status}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedTransfer(t)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>View</span>
                            </button>
                            {isPending && (
                              <button
                                type="button"
                                onClick={() => setConfirmApprove(t)}
                                className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Approve</span>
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
        title="Request Stock Transfer"
        subtitle="Creates a PENDING transfer from your authenticated branch via POST /api/stock-transfers"
        onClose={() => setCreateOpen(false)}
      >
        {formError && <div className="mb-4"><StatusAlert variant="error" message={formError} /></div>}
        {!user?.branch_id && (
          <div className="mb-4">
            <StatusAlert
              variant="warning"
              message="Your Super Admin account has branch_id = null; the backend controller determines source branch from req.user.branch_id."
            />
          </div>
        )}
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="tr-med" className="mb-1 block text-sm font-medium text-slate-700">
              Medicine
            </label>
            <select
              id="tr-med"
              value={medicineId}
              onChange={(e) => setMedicineId(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {medicines.map((m) => (
                <option key={m.id} value={String(m.id)}>
                  {m.name}
                </option>
              ))}
            </select>
            {user?.branch_id && (
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Available in Branch #{user.branch_id}: {formatNumber(sourceAvailableForMed)} units
              </p>
            )}
          </div>

          <div>
            <label htmlFor="tr-dest" className="mb-1 block text-sm font-medium text-slate-700">
              Destination Branch
            </label>
            <select
              id="tr-dest"
              value={toBranchId}
              onChange={(e) => setToBranchId(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {destinationBranches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name} ({b.city})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tr-qty" className="mb-1 block text-sm font-medium text-slate-700">
              Transfer Quantity
            </label>
            <input
              id="tr-qty"
              type="number"
              min="1"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="10"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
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
              {submitting ? 'Submitting...' : 'Submit Transfer'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedTransfer)}
        title={selectedTransfer ? `Transfer #${selectedTransfer.id}` : 'Transfer Details'}
        onClose={() => setSelectedTransfer(null)}
      >
        {selectedTransfer && (
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Medicine</dt>
              <dd className="font-medium text-slate-900">
                {selectedTransfer.medicine_name || medicineMap.get(Number(selectedTransfer.medicine_id)) || `#${selectedTransfer.medicine_id}`}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">From Branch</dt>
              <dd className="text-slate-900">
                {selectedTransfer.from_branch_name || branchMap.get(Number(selectedTransfer.from_branch_id)) || `Branch #${selectedTransfer.from_branch_id}`}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">To Branch</dt>
              <dd className="text-slate-900">
                {selectedTransfer.to_branch_name || branchMap.get(Number(selectedTransfer.to_branch_id)) || `Branch #${selectedTransfer.to_branch_id}`}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Quantity</dt>
              <dd className="font-mono font-semibold text-slate-900">{selectedTransfer.quantity}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Status</dt>
              <dd className="font-semibold text-teal-700">{selectedTransfer.status}</dd>
            </div>
            {selectedTransfer.created_at && (
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Created At</dt>
                <dd className="text-slate-700 tabular-nums">{formatDateTime(selectedTransfer.created_at)}</dd>
              </div>
            )}
          </dl>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmApprove)}
        title="Approve Stock Transfer"
        message={
          confirmApprove
            ? `Approving Transfer #${confirmApprove.id} will move ${confirmApprove.quantity} units from Branch #${confirmApprove.from_branch_id} to Branch #${confirmApprove.to_branch_id} and mark it COMPLETED.`
            : ''
        }
        confirmLabel="Approve & Complete"
        loading={approving}
        onConfirm={handleApprove}
        onCancel={() => setConfirmApprove(null)}
      />
    </div>
  );
};
