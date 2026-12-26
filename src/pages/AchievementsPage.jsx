import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Download,
  Pencil,
  Trash2,
  ExternalLink,
  Trophy,
  Upload,
  Search,
  Loader2,
} from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENT_LEVELS, LEVEL_MAP } from '../lib/constants.js';
import { exportJsonToExcel, formatDateID, todayISO } from '../lib/formatters.js';
import Modal from '../components/ui/Modal.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const EMPTY_FORM = {
  student_id: '',
  title: '',
  category: 'akademik',
  level: 'kecamatan',
  rank_achieved: 'Juara 1',
  organizer: '',
  achievement_date: todayISO(),
  description: '',
};

export default function AchievementsPage() {
  const toast = useToast();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [certFile, setCertFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: ach, error: achErr }, { data: stu }] = await Promise.all([
        supabase
          .from('achievements')
          .select('*, students(full_name, nisn, current_rombel_name)')
          .order('achievement_date', { ascending: false }),
        supabase
          .from('students')
          .select('id, full_name, nisn, current_rombel_name')
          .eq('status', 'aktif')
          .order('full_name', { ascending: true }),
      ]);
      if (achErr) throw achErr;
      setItems(ach || []);
      setStudents(stu || []);
    } catch (err) {
      toast.error(`Gagal memuat prestasi: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = items.filter((item) => {
    const matchCategory = !categoryFilter || item.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      (item.students?.full_name || '').toLowerCase().includes(q) ||
      (item.organizer || '').toLowerCase().includes(q);
    return matchCategory && matchQuery;
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setCertFile(null);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      student_id: item.student_id,
      title: item.title || '',
      category: item.category || 'akademik',
      level: item.level || 'kecamatan',
      rank_achieved: item.rank_achieved || '',
      organizer: item.organizer || '',
      achievement_date: item.achievement_date || todayISO(),
      description: item.description || '',
    });
    setCertFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.student_id || !form.title.trim()) {
      toast.error('Siswa dan judul prestasi wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      let certificateUrl = editing?.certificate_url || '';
      let certificatePath = editing?.certificate_path || '';

      if (certFile) {
        const ext = certFile.name.split('.').pop();
        const filePath = `${form.student_id}/${Date.now()}.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from('certificates')
          .upload(filePath, certFile, { upsert: true });

        if (uploadErr) throw uploadErr;

        const { data: pubData } = supabase.storage.from('certificates').getPublicUrl(filePath);
        certificateUrl = pubData.publicUrl;
        certificatePath = filePath;
      }

      const payload = {
        ...form,
        title: form.title.trim(),
        certificate_url: certificateUrl,
        certificate_path: certificatePath,
        created_by: editing ? editing.created_by : user?.id || null,
      };

      if (editing) {
        const { error } = await supabase.from('achievements').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast.success('Data prestasi berhasil diperbarui.');
      } else {
        const { error } = await supabase.from('achievements').insert(payload);
        if (error) throw error;
        toast.success('Prestasi siswa berhasil ditambahkan.');
      }

      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(`Gagal menyimpan prestasi: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from('achievements').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      toast.success('Data prestasi berhasil dihapus.');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(`Gagal menghapus prestasi: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = () => {
    const rows = filtered.map((a, idx) => ({
      No: idx + 1,
      'Nama Siswa': a.students?.full_name || '-',
      NISN: a.students?.nisn || '-',
      Kelas: a.students?.current_rombel_name || '-',
      'Judul Prestasi': a.title,
      Kategori: a.category,
      Tingkat: LEVEL_MAP[a.level] || a.level,
      Peringkat: a.rank_achieved,
      Penyelenggara: a.organizer || '',
      Tanggal: a.achievement_date,
      'Tautan Piagam': a.certificate_url || '',
    }));
    exportJsonToExcel(rows, 'rekap_prestasi_siswa_sdn4_danger.xlsx', 'Prestasi');
    toast.success('Rekap prestasi berhasil diekspor ke Excel.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Manajemen Prestasi Siswa</h2>
          <p className="text-sm text-slate-500">
            Catat pencapaian akademik &amp; non-akademik beserta scan piagam/sertifikat.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Ekspor Excel
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Tambah Prestasi
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-12">
        <div className="relative md:col-span-8">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul prestasi, nama siswa, atau penyelenggara..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-10 pr-4 text-sm outline-none focus:border-brand-500"
          />
        </div>
        <div className="md:col-span-4">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
          >
            <option value="">Semua Kategori</option>
            {ACHIEVEMENT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex h-52 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Trophy}
              title="Belum ada data prestasi"
              description="Klik tombol Tambah Prestasi untuk mulai mendokumentasikan capaian siswa."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3">Prestasi</th>
                  <th className="px-4 py-3">Siswa</th>
                  <th className="px-4 py-3">Kategori / Tingkat</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Piagam</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{a.title}</p>
                      <p className="text-xs text-slate-500">
                        {a.rank_achieved} • {a.organizer || '-'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-800">{a.students?.full_name || '-'}</p>
                      <p className="text-xs text-slate-500">{a.students?.current_rombel_name || '-'}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-violet-700">
                        {a.category}
                      </span>
                      <p className="mt-1 text-xs text-slate-500">{LEVEL_MAP[a.level] || a.level}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {formatDateID(a.achievement_date)}
                    </td>
                    <td className="px-4 py-3.5">
                      {a.certificate_url ? (
                        <a
                          href={a.certificate_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                        >
                          Lihat
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(a)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(a)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Prestasi Siswa' : 'Tambah Prestasi Siswa'}
        size="lg"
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
              form="achievement-form"
              disabled={saving}
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Prestasi'}
            </button>
          </>
        }
      >
        <form id="achievement-form" onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Pilih Siswa *</label>
            <select
              required
              value={form.student_id}
              onChange={(e) => setForm({ ...form, student_id: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            >
              <option value="">-- Pilih Siswa --</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.current_rombel_name || 'Tanpa Rombel'})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Judul / Nama Lomba *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Contoh: Olimpiade Matematika SD (OSN)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Kategori</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            >
              {ACHIEVEMENT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Tingkat</label>
            <select
              value={form.level}
              onChange={(e) => setForm({ ...form, level: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            >
              {ACHIEVEMENT_LEVELS.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Peringkat / Raihan</label>
            <input
              type="text"
              value={form.rank_achieved}
              onChange={(e) => setForm({ ...form, rank_achieved: e.target.value })}
              placeholder="Contoh: Juara 1"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Prestasi</label>
            <input
              type="date"
              value={form.achievement_date}
              onChange={(e) => setForm({ ...form, achievement_date: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Penyelenggara</label>
            <input
              type="text"
              value={form.organizer}
              onChange={(e) => setForm({ ...form, organizer: e.target.value })}
              placeholder="Contoh: Dinas Pendidikan dan Kebudayaan Kab. Lombok Timur"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Unggah Scan Piagam / Sertifikat (bucket: <code>certificates</code>)
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600 hover:border-brand-400">
              <Upload className="h-4 w-4 text-brand-600" />
              <span className="truncate">
                {certFile ? certFile.name : editing?.certificate_url ? 'Ganti file piagam (opsional)' : 'Pilih gambar/PDF piagam'}
              </span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => setCertFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Keterangan Tambahan</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Hapus Prestasi"
        message={`Hapus prestasi "${deleteTarget?.title}"?`}
      />
    </div>
  );
}
