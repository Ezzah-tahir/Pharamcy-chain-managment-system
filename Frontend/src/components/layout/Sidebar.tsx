import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Building2,
  ClipboardList,
  DatabaseBackup,
  DollarSign,
  LayoutDashboard,
  Package,
  Pill,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Truck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { UserRole } from '../../types/api';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN', 'USER'] },
  { label: 'Branch Management', to: '/branches', icon: Building2, roles: ['SUPER_ADMIN'] },
  { label: 'User Management', to: '/users', icon: Users, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  { label: 'Medicines', to: '/medicines', icon: Pill, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN', 'USER'] },
  { label: 'Inventory', to: '/inventory', icon: Package, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN', 'USER'] },
  { label: 'Suppliers', to: '/suppliers', icon: Truck, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  { label: 'Customers', to: '/customers', icon: UserCheck, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN', 'USER'] },
  { label: 'Purchase Orders', to: '/purchase-orders', icon: ClipboardList, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  { label: 'Sales & POS', to: '/sales', icon: ShoppingCart, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN', 'USER'] },
  { label: 'Stock Transfers', to: '/transfers', icon: ArrowLeftRight, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  { label: 'Finance', to: '/finance', icon: DollarSign, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  { label: 'Audit Logs', to: '/audit-logs', icon: Activity, roles: ['SUPER_ADMIN'] },
  { label: 'Backup & Restore', to: '/backup', icon: DatabaseBackup, roles: ['SUPER_ADMIN'] },
  { label: 'Security', to: '/security', icon: ShieldAlert, roles: ['SUPER_ADMIN'] },
  { label: 'Settings', to: '/settings', icon: Settings, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  { label: 'My Profile', to: '/profile', icon: Settings, roles: ['USER'] },
];

interface SidebarProps {
  role: UserRole;
  branchId: number | null;
  mobileOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ role, branchId, mobileOpen, onClose }) => {
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  const navContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white font-bold text-sm">
            PC
          </div>
          <span className="font-semibold text-base tracking-tight text-white whitespace-nowrap">
            PharmaChain
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-slate-800 px-5 py-3 text-xs text-slate-400">
        <span>{role.replace('_', ' ')}</span>
        <span aria-hidden="true"> · </span>
        <span>{branchId ? `Branch #${branchId}` : 'All Branches'}</span>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-50 h-full w-64 max-w-[80vw]">{navContent}</aside>
        </div>
      )}
    </>
  );
};
