import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  ShieldCheck,
  Loader2,
  ToggleLeft,
  ToggleRight,
  Search,
  Users,
  CheckCircle2,
  Ban,
  Mail,
  Upload,
  Download,
  Info,
} from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { ROLE_MAP } from '../lib/constants.js';
import { exportJsonToExcel } from '../lib/formatters.js';
import Modal from '../components/ui/Modal.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const EMPTY_FORM = {
  email: '',
  full_name: '',
  role: 'operator',
  is_active: true,
  notes: '',
};

function isBelajarId(email) {
  return String(email || '').trim().toLowerCase().endsWith('.belajar.id') ||
    String(email || '').trim().toLowerCase().endsWith('@belajar.id');
}

function getEmailBadge(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (isBelajarId(clean)) {
    return { label: 'belajar.id', className: 'bg-sky-50 text-sky-700 border-sky-200' };
  }
  if (clean.endsWith('@internal.sdn4danger.sch.id')) {
    return { label: 'internal', className: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
  return { label: 'umum', className: 'bg-amber-50 text-amber-700 border-amber-200' };
}

export default function OperatorsPage() {
  const toast = useToast();
  const { user, allowedUser } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkDefaultRole, setBulkDefaultRole] = useState('operator');
  const [bulkSaving, setBulkSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('allowed_users')
        .select('*')
        .order('role', { ascending: false })
        .order('email', { ascending: true });
      if (error) throw error;
      setRows(data || []);
    } catch (err) {
      toast.error(`Gagal memuat daftar pengguna: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const stats = useMemo(() => {
    const active = rows.filter((r) => r.is_active).length;
    const inactive = rows.length - active;
    const belajarCount = rows.filter((r) => isBelajarId(r.email)).length;
    return { total: rows.length, active, inactive, belajarCount };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchQuery =
        !q ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.full_name || '').toLowerCase().includes(q) ||
        (r.notes || '').toLowerCase().includes(q);
      const matchRole = !roleFilter || r.role === roleFilter;
      const matchStatus =
        !statusFilter ||
        (statusFilter === 'aktif' ? r.is_active : !r.is_active);
      return matchQuery && matchRole && matchStatus;
    });
  }, [rows, search, roleFilter, statusFilter]);

  const parsedBulk = useMemo(() => {
    return bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/[,;\t]+/).map((p) => p.trim());
        const email = (parts[0] || '').toLowerCase();
        const full_name = parts[1] || '';
        const roleRaw = (parts[2] || '').toLowerCase();
        const role = roleRaw === 'kepsek' ? 'kepsek' : bulkDefaultRole;
        return { email, full_name, role };
      })
      .filter((item) => item.email.includes('@') && item.email.includes('.'));
  }, [bulkText, bulkDefaultRole]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      email: row.email || '',
      full_name: row.full_name || '',
      role: row.role || 'operator',
      is_active: Boolean(row.is_active),
      notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const email = form.email.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      toast.error('Masukkan alamat email yang valid.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        email,
        full_name: form.full_name.trim(),
        role: form.role,
        is_active: Boolean(form.is_active),
        notes: form.notes.trim(),
        created_by: editing ? editing.created_by : user?.id || null,
      };

      if (editing) {
        const { error } = await supabase.from('allowed_users').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast.success('Data pengguna berhasil diperbarui.');
      } else {
        const { error } = await supabase.from('allowed_users').insert(payload);
        if (error) throw error;
        toast.success(`Akun ${email} berhasil ditambahkan ke whitelist.`);
      }
      setModalOpen(false);
      loadRows();
    } catch (err) {
      toast.error(`Gagal menyimpan: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleBulkSave = async () => {
    if (!parsedBulk.length) {
      toast.error('Tidak ada alamat email valid yang terdeteksi.');
      return;
    }

    setBulkSaving(true);
    try {
      const uniqueMap = new Map();
      for (const item of parsedBulk) {
        uniqueMap.set(item.email, {
          email: item.email,
          full_name: item.full_name,
          role: item.role,
          is_active: true,
          notes: 'Ditambahkan massal',
          created_by: user?.id || null,
        });
      }

      const payload = Array.from(uniqueMap.values());
      const { error } = await supabase
        .from('allowed_users')
        .upsert(payload, { onConflict: 'email' });

      if (error) throw error;

      toast.success(`Berhasil menyimpan ${payload.length} akun pengguna belajar.id.`);
      setBulkText('');
      setBulkOpen(false);
      loadRows();
    } catch (err) {
      toast.error(`Gagal menambahkan massal: ${err.message}`);
    } finally {
      setBulkSaving(false);
    }
  };

  const handleToggleActive = async (row) => {
    if (row.email === allowedUser?.email) {
      toast.error('Anda tidak dapat menonaktifkan akun Super Admin Anda sendiri.');
      return;
    }
    try {
      const { error } = await supabase
        .from('allowed_users')
        .update({ is_active: !row.is_active })
        .eq('id', row.id);
      if (error) throw error;
      toast.success(`Akun ${row.email} berhasil ${row.is_active ? 'dinonaktifkan' : 'diaktifkan'}.`);
      loadRows();
    } catch (err) {
      toast.error(`Gagal mengubah status: ${err.message}`);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from('allowed_users').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      toast.success('Akun berhasil dihapus dari whitelist.');
      setDeleteTarget(null);
      loadRows();
    } catch (err) {
      toast.error(`Gagal menghapus: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = () => {
    const exportRows = filtered.map((r, idx) => ({
      No: idx + 1,
      Nama: r.full_name || '',
      Email: r.email,
      Role: r.role,
      Status: r.is_active ? 'Aktif' : 'Nonaktif',
      Catatan: r.notes || '',
    }));
    exportJsonToExcel(exportRows, 'daftar_pengguna_belajar_id_sdn4_danger.xlsx', 'Pengguna');
    toast.success('Daftar pengguna berhasil diekspor ke Excel.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-brand-600" />
            Pengelolaan Pengguna akun belajar.id
          </h2>
          <p className="text-sm text-slate-500">
            Khusus Super Admin. Atur siapa saja yang diizinkan masuk memakai Google <strong>@belajar.id</strong>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Ekspor
          </button>
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-100"
          >
            <Upload className="h-4 w-4" />
            Tambah Massal
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Tambah Akun
          </button>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Pengguna" value={stats.total} icon={Users} color="blue" />
        <StatCard title="Akun Aktif" value={stats.active} icon={CheckCircle2} color="emerald" />
        <StatCard title="Akun Nonaktif" value={stats.inactive} icon={Ban} color="rose" />
        <StatCard title="Akun belajar.id" value={stats.belajarCount} icon={Mail} color="cyan" />
      </div>

      {/* Info Cara Kerja */}
      <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50/80 p-4 text-xs leading-relaxed text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <div>
          <p className="font-bold">Cara kerja akses belajar.id:</p>
          <p className="mt-0.5">
            Tambahkan email resmi guru/operator/kepsek (misalnya{' '}
            <code className="rounded bg-white px-1.5 py-0.5">nama@guru.sd.belajar.id</code> atau{' '}
            <code className="rounded bg-white px-1.5 py-0.5">nama@admin.sd.belajar.id</code>).
            Akun yang <strong>tidak terdaftar</strong> atau berstatus <strong>Nonaktif</strong> akan otomatis
            ditolak saat mencoba login lewat Google.
          </p>
        </div>
      </div>

      {/* Pencarian & Filter */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, email belajar.id, atau catatan..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-10 pr-4 text-sm outline-none focus:border-brand-500"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
          >
            <option value="">Semua Role</option>
            <option value="operator">Operator Sekolah</option>
            <option value="kepsek">Kepala Sekolah</option>
            <option value="super_admin">Super Admin</option>
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
          >
            <option value="">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        </div>
      </div>

      {/* Tabel */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="Belum ada pengguna yang cocok"
              description="Tambahkan email @belajar.id secara satuan atau gunakan fitur Tambah Massal."
              action={
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Akun belajar.id
                </button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3">Nama &amp; Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Catatan</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((row) => {
                  const roleMeta = ROLE_MAP[row.role] || {
                    label: row.role,
                    badge: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  const domainBadge = getEmailBadge(row.email);
                  const isSelf = row.email === allowedUser?.email;
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-slate-900">{row.full_name || '-'}</p>
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${domainBadge.className}`}>
                            {domainBadge.label}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-slate-500">{row.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleMeta.badge}`}>
                          {roleMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(row)}
                          disabled={isSelf}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                            row.is_active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-slate-300 bg-slate-100 text-slate-500'
                          }`}
                        >
                          {row.is_active ? (
                            <ToggleRight className="h-4 w-4" />
                          ) : (
                            <ToggleLeft className="h-4 w-4" />
                          )}
                          {row.is_active ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">{row.notes || '-'}</td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(row)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(row)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              title="Hapus"
                            >
                              <Trash2 className="h-4 w-4" />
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
        )}
      </div>

      {/* Modal Tambah / Edit Satuan */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Akses Pengguna' : 'Tambah Akun belajar.id'}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              form="operator-form"
              disabled={saving}
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </>
        }
      >
        <form id="operator-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email belajar.id *</label>
            <input
              type="email"
              required
              disabled={Boolean(editing)}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="nama@guru.sd.belajar.id"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500 disabled:bg-slate-100"
            />
            {form.email.trim() && !isBelajarId(form.email) && !form.email.includes('@internal.') && (
              <p className="mt-1 text-[11px] text-amber-600">
                Catatan: Tombol Google OAuth dikhususkan untuk domain <code>belajar.id</code>.
              </p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Lengkap</label>
            <input
              type="text"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="Nama Guru / Operator / Kepala Sekolah"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            >
              <option value="operator">Operator Sekolah</option>
              <option value="kepsek">Kepala Sekolah</option>
              {editing?.role === 'super_admin' && <option value="super_admin">Super Admin</option>}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Catatan</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Misal: Operator Dapodik / Wali Kelas 6"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            Aktifkan akses login akun ini
          </label>
        </form>
      </Modal>

      {/* Modal Tambah Massal */}
      <Modal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Tambah Massal Akun belajar.id"
        subtitle="Tempel daftar email belajar.id (satu baris satu akun) untuk mendaftarkan banyak guru/operator sekaligus."
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setBulkOpen(false)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleBulkSave}
              disabled={!parsedBulk.length || bulkSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {bulkSaving ? 'Menyimpan...' : `Simpan ${parsedBulk.length} Akun`}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-600">
              Format: <code>email</code> atau <code>email, Nama Lengkap, operator/kepsek</code>
            </p>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600">Role default:</span>
              <select
                value={bulkDefaultRole}
                onChange={(e) => setBulkDefaultRole(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs outline-none focus:border-brand-500"
              >
                <option value="operator">Operator</option>
                <option value="kepsek">Kepala Sekolah</option>
              </select>
            </div>
          </div>

          <textarea
            rows={7}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={`budi@guru.sd.belajar.id, Budi Santoso, operator\nsiti@admin.sd.belajar.id, Siti Aminah, kepsek\nani@guru.sd.belajar.id`}
            className="w-full rounded-xl border border-slate-300 p-3.5 font-mono text-xs leading-relaxed outline-none focus:border-brand-500"
          />

          {parsedBulk.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="mb-2 text-xs font-semibold text-slate-700">
                Terdeteksi {parsedBulk.length} akun valid:
              </p>
              <div className="max-h-36 space-y-1 overflow-y-auto text-xs">
                {parsedBulk.slice(0, 20).map((item, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 rounded bg-white px-2.5 py-1">
                    <span className="truncate font-mono text-slate-700">{item.email}</span>
                    <span className="shrink-0 text-slate-500">
                      {item.full_name || '-'} • <strong>{item.role}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Hapus Akses Akun"
        message={`Hapus "${deleteTarget?.email}" dari whitelist? Pengguna ini tidak akan bisa login lagi.`}
      />
    </div>
  );
}
