import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Plus, Search } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { StatCard } from '../../components/common/StatCard';
import { StatusAlert } from '../../components/common/StatusAlert';
import { extractApiError } from '../../services/api';
import { pharmacyService } from '../../services/pharmacyService';
import type { Branch } from '../../types/api';
import { formatDateTime, formatNumber } from '../../utils/formatters';

const PAGE_SIZE = 10;

export const BranchesPage: React.FC = () => {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);

  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadBranches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await pharmacyService.getBranches();
      setBranches(list);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load branches from backend.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  const cities = useMemo(() => {
    const unique = new Set<string>();
    branches.forEach((b) => {
      if (b.city) unique.add(b.city);
    });
    return Array.from(unique).sort();
  }, [branches]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches.filter((b) => {
      const matchesCity = cityFilter === 'ALL' || b.city === cityFilter;
      const matchesSearch =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.city.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        String(b.id).includes(q);
      return matchesCity && matchesSearch;
    });
  }, [branches, search, cityFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [search, cityFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !city.trim() || !phone.trim()) {
      setFormError('Branch name, city, and phone number are required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await pharmacyService.createBranch({
        name: name.trim(),
        city: city.trim(),
        phone: phone.trim(),
      });
      setSuccessMessage(`Branch created successfully (ID #${res.id}).`);
      setCreateOpen(false);
      setName('');
      setCity('');
      setPhone('');
      await loadBranches();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to create branch.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Branch Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            Super Admin control for pharmacy chain locations in Oracle BRANCHES.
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
          <span>Add Branch</span>
        </button>
      </div>

      {successMessage && <StatusAlert variant="success" message={successMessage} />}
      {error && <StatusAlert variant="error" title="Error loading branches" message={error} onRetry={loadBranches} />}

      <StatusAlert
        variant="warning"
        title="Backend Endpoint Scope"
        message="GET /api/branches and POST /api/branches are active. Edit, delete, and activate/deactivate branch actions require adding PUT/DELETE /api/branches/:id routes in Express."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Branches" value={formatNumber(branches.length)} />
        <StatCard label="Cities Covered" value={formatNumber(cities.length)} />
        <StatCard label="Filtered Results" value={formatNumber(filtered.length)} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search branch name, city, phone..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="Filter by city"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-teal-600 focus:outline-none"
          >
            <option value="ALL">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No branches found"
              description="Adjust your search filter or add a new pharmacy branch."
              actionLabel="Add Branch"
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
                    <th className="px-4 py-3">Branch Name</th>
                    <th className="px-4 py-3">City</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((branch) => (
                    <tr key={branch.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                        #{branch.id}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{branch.name}</td>
                      <td className="px-4 py-3 text-slate-600">{branch.city}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {branch.phone}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedBranch(branch)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Details</span>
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
        title="Add New Branch"
        subtitle="Creates a record in Oracle BRANCHES via POST /api/branches"
        onClose={() => setCreateOpen(false)}
      >
        {formError && <div className="mb-4"><StatusAlert variant="error" message={formError} /></div>}
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="branch-name" className="mb-1 block text-sm font-medium text-slate-700">
              Branch Name
            </label>
            <input
              id="branch-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Pharmacy - Karachi Clifton"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <div>
            <label htmlFor="branch-city" className="mb-1 block text-sm font-medium text-slate-700">
              City
            </label>
            <input
              id="branch-city"
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Karachi"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <div>
            <label htmlFor="branch-phone" className="mb-1 block text-sm font-medium text-slate-700">
              Phone Number
            </label>
            <input
              id="branch-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="021-1234567"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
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
              {submitting ? 'Saving...' : 'Save Branch'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedBranch)}
        title="Branch Details"
        onClose={() => setSelectedBranch(null)}
      >
        {selectedBranch && (
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Branch ID</dt>
              <dd className="font-mono font-medium text-slate-900">#{selectedBranch.id}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Name</dt>
              <dd className="font-medium text-slate-900">{selectedBranch.name}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">City</dt>
              <dd className="text-slate-900">{selectedBranch.city}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-500">Phone</dt>
              <dd className="font-mono text-slate-900">{selectedBranch.phone}</dd>
            </div>
            {selectedBranch.created_at && (
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Created At</dt>
                <dd className="text-slate-700 tabular-nums">
                  {formatDateTime(selectedBranch.created_at)}
                </dd>
              </div>
            )}
          </dl>
        )}
      </Modal>
    </div>
  );
};
