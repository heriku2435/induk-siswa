import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, ShieldCheck, Loader2, ToggleLeft, ToggleRight } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { ROLE_MAP } from '../lib/constants.js';
import Modal from '../components/ui/Modal.jsx';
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

export default function OperatorsPage() {
  const toast = useToast();
  const { user, allowedUser } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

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
      toast.error(`Gagal memuat daftar operator: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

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
        toast.success('Data operator berhasil diperbarui.');
      } else {
        const { error } = await supabase.from('allowed_users').insert(payload);
        if (error) throw error;
        toast.success('Akun operator berhasil ditambahkan ke whitelist.');
      }
      setModalOpen(false);
      loadRows();
    } catch (err) {
      toast.error(`Gagal menyimpan: ${err.message}`);
    } finally {
      setSaving(false);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-brand-600" />
            Manajemen Operator &amp; Whitelist
          </h2>
          <p className="text-sm text-slate-500">
            Khusus Super Admin. Kelola akun <strong>@belajar.id</strong> yang diizinkan masuk ke sistem.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          Tambah Akun belajar.id
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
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
                {rows.map((row) => {
                  const roleMeta = ROLE_MAP[row.role] || {
                    label: row.role,
                    badge: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  const isSelf = row.email === allowedUser?.email;
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{row.full_name || '-'}</p>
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Akses Operator' : 'Tambah Akun belajar.id'}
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
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email *</label>
            <input
              type="email"
              required
              disabled={Boolean(editing)}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="nama@guru.sd.belajar.id"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500 disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Lengkap</label>
            <input
              type="text"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              placeholder="Nama Operator / Kepala Sekolah"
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
              placeholder="Opsional"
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
