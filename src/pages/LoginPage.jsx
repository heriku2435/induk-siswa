import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  GraduationCap,
  ShieldCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { APP_FULL_NAME, SCHOOL_SHORT_NAME, INTERNAL_ADMIN_DOMAIN } from '../lib/constants.js';

export default function LoginPage() {
  const {
    user,
    allowedUser,
    authError,
    clearAuthError,
    signInWithGoogle,
    signInSuperAdmin,
    isConfigured,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('belajar'); // 'belajar' | 'admin'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (user && allowedUser?.is_active) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, allowedUser, navigate]);

  const displayedError = localError || authError || location.state?.authError || '';

  const handleGoogleLogin = async () => {
    setLocalError('');
    clearAuthError();
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setLocalError(err.message || 'Gagal memulai login Google belajar.id.');
      setSubmitting(false);
    }
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setLocalError('');
    clearAuthError();
    setSubmitting(true);
    try {
      await signInSuperAdmin(username, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setLocalError(err.message || 'Login gagal. Periksa username dan password Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-900 via-brand-900 to-slate-900 px-4 py-10">
      <div className="mx-auto grid w-full max-w-4xl overflow-hidden rounded-3xl bg-white shadow-2xl md:grid-cols-12">
        {/* Left Branding Panel */}
        <div className="flex flex-col justify-between bg-slate-900 p-8 text-white md:col-span-5">
          <div>
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 shadow-lg shadow-brand-900/50">
              <GraduationCap className="h-6 w-6 text-white" />
            </div>
            <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-brand-300">
              {SCHOOL_SHORT_NAME}
            </p>
            <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight">
              {APP_FULL_NAME}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Portal terpadu untuk mengelola data induk siswa, rombongan belajar, jejak nilai rapor,
              arsip prestasi, dan administrasi surat resmi ber-QR Code.
            </p>
          </div>

          <div className="mt-8 space-y-2.5 border-t border-slate-800 pt-5 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Terintegrasi sinkronisasi Dapodik lokal</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Akses aman berbasis whitelist RBAC</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Verifikasi keaslian surat via QR Code</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center p-8 md:col-span-7 md:p-10">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Masuk ke Sistem</h2>
            <p className="mt-1 text-sm text-slate-500">
              Pilih metode masuk sesuai akun sekolah Anda.
            </p>
          </div>

          {!isConfigured && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-800">
              <p className="font-bold">Konfigurasi Supabase belum terdeteksi</p>
              <p className="mt-1">
                Salin <code>.env.example</code> menjadi <code>.env</code> lalu isi{' '}
                <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code>.
              </p>
            </div>
          )}

          {/* Mode Tabs */}
          <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('belajar');
                setLocalError('');
              }}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                mode === 'belajar'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Akun belajar.id
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('admin');
                setLocalError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                mode === 'admin'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Super Admin
            </button>
          </div>

          {displayedError && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{displayedError}</span>
            </div>
          )}

          {mode === 'belajar' ? (
            <div className="mt-6 space-y-5">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={submitting}
                className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-brand-400 hover:bg-brand-50/40 disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-5 w-5 animate-spin text-brand-600" />
                ) : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                )}
                Masuk dengan Akun belajar.id
              </button>

              <div className="rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
                <p className="font-semibold text-slate-800">Ketentuan Akses Guru &amp; Operator:</p>
                <p className="mt-1">
                  Hanya email domain <strong>@belajar.id</strong> yang telah didaftarkan dan
                  diaktifkan oleh Super Admin pada sistem yang dapat masuk.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAdminLogin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Username atau Email
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: bossadmin atau email terdaftar"
                    autoComplete="username"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>
                {username.trim() && !username.includes('@') && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Dipetakan otomatis ke akun internal:{' '}
                    <span className="font-mono font-medium text-slate-700">
                      {username.trim().toLowerCase()}@{INTERNAL_ADMIN_DOMAIN}
                    </span>
                  </p>
                )}
                {!username.trim() && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Bisa masuk cukup dengan <strong>username</strong> (tanpa email) atau langsung memakai{' '}
                    <strong>email yang terdaftar</strong>.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password Super Admin"
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-10 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Masuk sebagai Super Admin
              </button>
            </form>
          )}
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-slate-300/80">
        &copy; {new Date().getFullYear()} {SCHOOL_SHORT_NAME} • {APP_FULL_NAME}
      </p>
    </div>
  );
}
