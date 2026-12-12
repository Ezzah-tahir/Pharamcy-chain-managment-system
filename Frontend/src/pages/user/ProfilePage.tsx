import React from 'react';
import { useAuth } from '../../context/AuthContext';

export const ProfilePage: React.FC = () => {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Profile</h1>
        <p className="mt-1 text-sm text-slate-500">
          Authenticated account details returned by the central Express + Oracle session.
        </p>
      </div>

      <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-6">
        <dl className="divide-y divide-slate-100 text-sm">
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">User ID</dt>
            <dd className="font-mono font-medium text-slate-900 tabular-nums">#{user.id}</dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Full Name</dt>
            <dd className="font-medium text-slate-900">{user.name}</dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Email Address</dt>
            <dd className="font-medium text-slate-900">{user.email}</dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Assigned Role</dt>
            <dd className="font-medium text-teal-700">{user.role}</dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Assigned Branch</dt>
            <dd className="font-mono font-medium text-slate-900">
              {user.branch_id ? `Branch #${user.branch_id}` : 'Central (All Branches)'}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
};
