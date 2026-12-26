import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Trophy,
  FileText,
  Settings,
  RefreshCw,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_MAP, SCHOOL_SHORT_NAME, APP_NAME } from '../lib/constants.js';

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, allowedUser, isSuperAdmin, signOut } = useAuth();
  const location = useLocation();

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/students', label: 'Data Induk Siswa', icon: Users },
    { to: '/achievements', label: 'Prestasi Siswa', icon: Trophy },
    { to: '/letters', label: 'Administrasi Surat', icon: FileText },
    { to: '/sync-logs', label: 'Sinkronisasi Dapodik', icon: RefreshCw },
    { to: '/settings', label: 'Profil Sekolah', icon: Settings },
    ...(isSuperAdmin
      ? [{ to: '/operators', label: 'Pengguna belajar.id', icon: ShieldCheck }]
      : []),
  ];

  const roleMeta = ROLE_MAP[allowedUser?.role] || {
    label: 'Pengguna',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const displayName =
    allowedUser?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Pengguna';

  const currentNav = navItems.find((item) => location.pathname.startsWith(item.to));

  const renderSidebarContent = (onNavigate) => (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <div className="flex items-center gap-3 border-b border-slate-800/80 px-5 py-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-lg shadow-brand-900/40">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-base font-bold tracking-tight text-white">
            {APP_NAME}
          </div>
          <div className="truncate text-xs font-medium text-slate-400">
            {SCHOOL_SHORT_NAME}
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Menu Utama
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* User Footer */}
      <div className="border-t border-slate-800/80 p-3">
        <div className="mb-2 rounded-xl bg-slate-800/70 p-3">
          <p className="truncate text-sm font-semibold text-white">{displayName}</p>
          <p className="truncate text-xs text-slate-400">{allowedUser?.email || user?.email}</p>
          <span className="mt-2 inline-flex rounded-full border border-slate-600 bg-slate-700/80 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
            {roleMeta.label}
          </span>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-rose-600 hover:border-rose-600 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 bg-slate-900 lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-slate-900 shadow-2xl">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
            {renderSidebarContent(() => setSidebarOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">
                {currentNav?.label || 'SIDIS SDN 4 Danger'}
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Sistem Informasi Data Induk, Prestasi &amp; Administrasi Surat Siswa
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className={`hidden rounded-full border px-2.5 py-1 text-xs font-semibold sm:inline-flex ${roleMeta.badge}`}>
              {roleMeta.label}
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
              {displayName.charAt(0).toUpperCase()}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="print-only-container flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
