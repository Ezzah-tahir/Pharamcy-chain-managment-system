
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Plus, Search } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { StatCard } from '../../components/common/StatCard';
import { StatusAlert } from '../../components/common/StatusAlert';
import { extractApiError } from '../../services/api';
import { pharmacyService } from '../../services/pharmacyService';
import type { Branch, Customer, SaleRecord } from '../../types/api';
import { formatCurrency, formatDateTime, formatNumber } from '../../utils/formatters';

const PAGE_SIZE = 10;

export const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [branchId, setBranchId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [custList, salesList, branchList] = await Promise.all([
        pharmacyService.getCustomers(),
        pharmacyService.getSales(),
        pharmacyService.getBranches(),
      ]);

      setCustomers(custList);
      setSales(salesList);
      setBranches(branchList);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load customers.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        String(c.id).includes(q)
    );
  }, [customers, search]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [search]);

  const customerSales = useMemo(() => {
    if (!selectedCustomer) return [];
    return sales.filter((s) => Number(s.customer_id) === Number(selectedCustomer.id));
  }, [selectedCustomer, sales]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !phone.trim() || !branchId) {
      setFormError('Customer name, phone number and branch are required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await pharmacyService.createCustomer({
        name: name.trim(),
        phone: phone.trim(),
        branch_id: Number(branchId),
      });

      setSuccessMessage(`Customer registered successfully (ID #${res.id}).`);
      setCreateOpen(false);
      setName('');
      setPhone('');
      setBranchId('');
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to register customer.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Customer Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Patient and customer directory synced with Oracle CUSTOMERS.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Add Customer</span>
        </button>
      </div>

      {successMessage && <StatusAlert variant="success" message={successMessage} />}
      {error && <StatusAlert variant="error" title="Error loading customers" message={error} onRetry={loadData} />}

      <StatusAlert
        variant="warning"
        title="Backend Endpoint Scope"
        message="GET /api/customers and POST /api/customers are active. Update/delete actions require adding PUT/DELETE /api/customers/:id; purchase history below is matched from visible GET /api/sales records."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="Total Customers" value={formatNumber(customers.length)} />
        <StatCard label="Matching Search" value={formatNumber(filtered.length)} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name or phone..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>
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
              title="No customers found"
              description="Add a customer to attach them to POS sales invoices."
              actionLabel="Add Customer"
              onAction={() => setCreateOpen(true)}
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Customer Name</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3 text-right">Details & History</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                        #{c.id}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{c.phone}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedCustomer(c)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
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
        title="Add Customer"
        subtitle="Creates a record in Oracle CUSTOMERS via POST /api/customers"
        onClose={() => setCreateOpen(false)}
      >
        {formError && <div className="mb-4"><StatusAlert variant="error" message={formError} /></div>}
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="cust-name" className="mb-1 block text-sm font-medium text-slate-700">
              Customer Name
            </label>
            <input
              id="cust-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ali Khan"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cust-phone" className="mb-1 block text-sm font-medium text-slate-700">
              Phone Number
            </label>
            <input
              id="cust-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="03001234567"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cust-branch" className="mb-1 block text-sm font-medium text-slate-700">
              Branch
            </label>
            <select
              id="cust-branch"
              required
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            >
              <option value="">Select Branch</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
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
              {submitting ? 'Saving...' : 'Save Customer'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedCustomer)}
        title="Customer Profile & Purchase History"
        onClose={() => setSelectedCustomer(null)}
        maxWidthClass="max-w-xl"
      >
        {selectedCustomer && (
          <div className="space-y-5">
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Customer ID</dt>
                <dd className="font-mono font-medium text-slate-900">#{selectedCustomer.id}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Name</dt>
                <dd className="font-medium text-slate-900">{selectedCustomer.name}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Phone</dt>
                <dd className="font-mono text-slate-900">{selectedCustomer.phone}</dd>
              </div>
            </dl>

            <div>
              <h3 className="mb-2 text-xs font-semibold text-slate-700">
                Recorded Branch Invoices ({customerSales.length})
              </h3>
              {customerSales.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  No sales linked to this customer in accessible branch records.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        <th className="px-3 py-2">Invoice</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customerSales.map((s) => (
                        <tr key={s.id}>
                          <td className="px-3 py-2 font-mono font-medium text-slate-900">#{s.id}</td>
                          <td className="px-3 py-2 text-slate-600 tabular-nums">
                            {formatDateTime(s.sale_date || s.created_at)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold text-teal-700 tabular-nums">
                            {formatCurrency(s.total_amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
