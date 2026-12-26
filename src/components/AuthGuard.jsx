import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { UNAUTHORIZED_MESSAGE } from '../lib/constants.js';

export default function AuthGuard({ children, allowedRoles }) {
  const { user, allowedUser, loading, role } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Memverifikasi akses akun Anda...
        </p>
      </div>
    );
  }

  if (!user || !allowedUser || !allowedUser.is_active) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname, authError: !allowedUser && user ? UNAUTHORIZED_MESSAGE : undefined }}
      />
    );
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role)) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Akses Dibatasi</h2>
        <p className="mt-2 text-sm text-slate-600">
          Halaman ini hanya dapat diakses oleh pengguna dengan hak akses khusus (Super Admin).
        </p>
      </div>
    );
  }

  return children;
}
