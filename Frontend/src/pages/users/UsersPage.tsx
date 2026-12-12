import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { StatCard } from '../../components/common/StatCard';
import { StatusAlert } from '../../components/common/StatusAlert';
import { useAuth } from '../../context/AuthContext';
import { extractApiError } from '../../services/api';
import { authService } from '../../services/authService';
import { pharmacyService } from '../../services/pharmacyService';
import type { Branch, UserRecord, UserRole } from '../../types/api';
import { formatNumber } from '../../utils/formatters';

const PAGE_SIZE = 10;

export const UsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

  const [users, setUsers] = useState<UserRecord[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('USER');
  const [branchId, setBranchId] = useState<string>(
    currentUser?.branch_id ? String(currentUser.branch_id) : ''
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [userList, branchList] = await Promise.all([
        pharmacyService.getUsers(),
        pharmacyService.getBranches(),
      ]);
      setUsers(
        isSuperAdmin || !currentUser?.branch_id
          ? userList
          : userList.filter((u) => Number(u.branch_id) === Number(currentUser.branch_id))
      );
      setBranches(branchList);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load users from backend.'));
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, currentUser?.branch_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const branchNameMap = useMemo(() => {
    const map = new Map<number, string>();
    branches.forEach((b) => map.set(Number(b.id), b.name));
    return map;
  }, [branches]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
      const matchesBranch =
        branchFilter === 'ALL' || String(u.branch_id ?? '') === branchFilter;
      const matchesSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q);
      return matchesRole && matchesBranch && matchesSearch;
    });
  }, [users, search, roleFilter, branchFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, branchFilter]);

  const openCreateModal = () => {
    setFormError(null);
    setName('');
    setEmail('');
    setPassword('');
    setRole('USER');
    setBranchId(
      isSuperAdmin
        ? branches[0]
          ? String(branches[0].id)
          : ''
        : currentUser?.branch_id
        ? String(currentUser.branch_id)
        : ''
    );
    setCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !email.trim() || !password) {
      setFormError('Name, email, and password are required.');
      return;
    }
    if (password.length < 6) {
      setFormError('Password must be at least 6 characters.');
      return;
    }

    const assignedRole: UserRole = isSuperAdmin ? role : 'USER';
    const assignedBranchId = isSuperAdmin
      ? assignedRole === 'SUPER_ADMIN'
        ? null
        : branchId
        ? Number(branchId)
        : null
      : currentUser?.branch_id ?? null;

    if (assignedRole !== 'SUPER_ADMIN' && !assignedBranchId) {
      setFormError('Please select an assigned branch for this user.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.registerUser({
        name: name.trim(),
        email: email.trim(),
        password,
        role: assignedRole,
        branch_id: assignedBranchId,
      });
      setSuccessMessage(`User registered successfully (ID #${res.id}).`);
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to register user.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">User Management</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isSuperAdmin
              ? 'Manage Super Admins, Branch Admins, and branch staff accounts.'
              : `Viewing and creating staff accounts strictly for Branch #${currentUser?.branch_id}.`}
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Create User</span>
        </button>
      </div>

      {successMessage && <StatusAlert variant="success" message={successMessage} />}
      {error && <StatusAlert variant="error" title="Error loading users" message={error} onRetry={loadData} />}

      <StatusAlert
        variant="warning"
        title="Backend Endpoint Scope"
        message="GET /api/users and POST /api/auth/register are active. Editing users or toggling active/inactive status requires adding dedicated PUT/PATCH user routes in Express."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Visible Users" value={formatNumber(users.length)} />
        <StatCard
          label="Branch Admins"
          value={formatNumber(users.filter((u) => u.role === 'BRANCH_ADMIN').length)}
        />
        <StatCard
          label="Staff Accounts"
          value={formatNumber(users.filter((u) => u.role === 'USER').length)}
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
              placeholder="Search name or email..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              aria-label="Filter by role"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
            >
              <option value="ALL">All Roles</option>
              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
              <option value="BRANCH_ADMIN">BRANCH_ADMIN</option>
              <option value="USER">USER</option>
            </select>

            {isSuperAdmin && (
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                aria-label="Filter by branch"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
              >
                <option value="ALL">All Branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}
          </div>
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
              title="No users match your filters"
              description="Try clearing filters or register a new user."
              actionLabel="Create User"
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
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Assigned Branch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginated.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                        #{u.id}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                      <td className="px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="px-4 py-3 font-mono text-xs text-teal-700">{u.role}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {u.branch_id
                          ? u.branch_name || branchNameMap.get(Number(u.branch_id)) || `Branch #${u.branch_id}`
                          : 'Central (All Branches)'}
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
        title="Register New User"
        subtitle="Creates an account via POST /api/auth/register with bcrypt hashing"
        onClose={() => setCreateOpen(false)}
      >
        {formError && <div className="mb-4"><StatusAlert variant="error" message={formError} /></div>}
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label htmlFor="user-name" className="mb-1 block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="user-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New Cashier"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="user-email" className="mb-1 block text-sm font-medium text-slate-700">
              Email Address
            </label>
            <input
              id="user-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="cashier@pharmacychain.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="user-password" className="mb-1 block text-sm font-medium text-slate-700">
              Initial Password
            </label>
            <input
              id="user-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="user-role" className="mb-1 block text-sm font-medium text-slate-700">
              Role
            </label>
            <select
              id="user-role"
              value={isSuperAdmin ? role : 'USER'}
              disabled={!isSuperAdmin}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
            >
              {isSuperAdmin ? (
                <>
                  <option value="BRANCH_ADMIN">BRANCH_ADMIN</option>
                  <option value="USER">USER</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                </>
              ) : (
                <option value="USER">USER (Branch Staff only)</option>
              )}
            </select>
          </div>

          <div>
            <label htmlFor="user-branch" className="mb-1 block text-sm font-medium text-slate-700">
              Branch Assignment
            </label>
            {isSuperAdmin ? (
              <select
                id="user-branch"
                value={role === 'SUPER_ADMIN' ? '' : branchId}
                disabled={role === 'SUPER_ADMIN'}
                onChange={(e) => setBranchId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
              >
                {role === 'SUPER_ADMIN' ? (
                  <option value="">Central (No branch restriction)</option>
                ) : (
                  branches.map((b) => (
                    <option key={b.id} value={String(b.id)}>
                      {b.name} ({b.city})
                    </option>
                  ))
                )}
              </select>
            ) : (
              <input
                id="user-branch"
                type="text"
                disabled
                value={`Branch #${currentUser?.branch_id ?? '—'} (Locked to your branch)`}
                className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
              />
            )}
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
              {submitting ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
