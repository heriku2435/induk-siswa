import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Plus,
  Download,
  Upload,
  Eye,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Users,
} from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { STUDENT_STATUS_OPTIONS, STUDENT_STATUS_MAP } from '../lib/constants.js';
import { exportJsonToExcel, formatTTL } from '../lib/formatters.js';
import Modal from '../components/ui/Modal.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import ReportGradesImportModal from '../components/ReportGradesImportModal.jsx';
import { useToast } from '../context/ToastContext.jsx';

const PAGE_SIZE = 15;

const EMPTY_FORM = {
  nis: '',
  nisn: '',
  nik: '',
  full_name: '',
  gender: 'L',
  birth_place: '',
  birth_date: '',
  religion: 'Islam',
  address: '',
  village: 'Danger',
  district: 'Masbagik',
  father_name: '',
  mother_name: '',
  guardian_name: '',
  parent_phone: '',
  current_rombel_id: '',
  current_rombel_name: '',
  status: 'aktif',
  pip_eligible: false,
  kip_number: '',
};

export default function StudentsPage() {
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [rombels, setRombels] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [rombelFilter, setRombelFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const loadRombels = useCallback(async () => {
    const { data } = await supabase
      .from('rombels')
      .select('id, name, grade_level, homeroom_teacher')
      .order('grade_level', { ascending: true })
      .order('name', { ascending: true });
    setRombels(data || []);
  }, []);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('students')
        .select('*', { count: 'exact' })
        .order('full_name', { ascending: true });

      const q = search.trim();
      if (q) {
        query = query.or(`full_name.ilike.%${q}%,nisn.ilike.%${q}%,nik.ilike.%${q}%`);
      }
      if (rombelFilter) {
        query = query.eq('current_rombel_name', rombelFilter);
      }
      if (statusFilter) {
        query = query.eq('status', statusFilter);
      }

      const from = (page - 1) * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data, count, error } = await query.range(from, to);

      if (error) throw error;
      setStudents(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      toast.error(`Gagal memuat data siswa: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [search, rombelFilter, statusFilter, page, toast]);

  useEffect(() => {
    loadRombels();
  }, [loadRombels]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (student) => {
    setEditing(student);
    setForm({
      nis: student.nis || '',
      nisn: student.nisn || '',
      nik: student.nik || '',
      full_name: student.full_name || '',
      gender: student.gender || 'L',
      birth_place: student.birth_place || '',
      birth_date: student.birth_date || '',
      religion: student.religion || 'Islam',
      address: student.address || '',
      village: student.village || '',
      district: student.district || '',
      father_name: student.father_name || '',
      mother_name: student.mother_name || '',
      guardian_name: student.guardian_name || '',
      parent_phone: student.parent_phone || '',
      current_rombel_id: student.current_rombel_id || '',
      current_rombel_name: student.current_rombel_name || '',
      status: student.status || 'aktif',
      pip_eligible: Boolean(student.pip_eligible),
      kip_number: student.kip_number || '',
    });
    setModalOpen(true);
  };

  const handleRombelChange = (rombelId) => {
    const found = rombels.find((r) => r.id === rombelId);
    setForm((prev) => ({
      ...prev,
      current_rombel_id: rombelId || '',
      current_rombel_name: found ? found.name : '',
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim()) {
      toast.error('Nama lengkap siswa wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        full_name: form.full_name.trim(),
        nisn: form.nisn.trim() || null,
        birth_date: form.birth_date || null,
        current_rombel_id: form.current_rombel_id || null,
      };

      if (editing) {
        const { error } = await supabase.from('students').update(payload).eq('id', editing.id);
        if (error) throw error;
        toast.success('Data siswa berhasil diperbarui.');
      } else {
        const { error } = await supabase.from('students').insert(payload);
        if (error) throw error;
        toast.success('Data siswa baru berhasil ditambahkan.');
      }

      setModalOpen(false);
      loadStudents();
    } catch (err) {
      toast.error(`Gagal menyimpan siswa: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from('students').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      toast.success('Data siswa berhasil dihapus.');
      setDeleteTarget(null);
      loadStudents();
    } catch (err) {
      toast.error(`Gagal menghapus siswa: ${err.message}`);
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .order('current_rombel_name', { ascending: true })
        .order('full_name', { ascending: true });
      if (error) throw error;

      const exportRows = (data || []).map((s, idx) => ({
        No: idx + 1,
        NIS: s.nis || '',
        NISN: s.nisn || '',
        NIK: s.nik || '',
        'Nama Lengkap': s.full_name,
        JK: s.gender,
        'Tempat, Tanggal Lahir': formatTTL(s.birth_place, s.birth_date),
        Rombel: s.current_rombel_name || '',
        Status: s.status,
        'Nama Ayah': s.father_name || '',
        'Nama Ibu': s.mother_name || '',
        Alamat: s.address || '',
        'Layak PIP': s.pip_eligible ? 'Ya' : 'Tidak',
      }));

      exportJsonToExcel(exportRows, 'data_induk_siswa_sdn4_danger.xlsx', 'Siswa');
      toast.success('Data siswa berhasil diekspor ke Excel.');
    } catch (err) {
      toast.error(`Ekspor gagal: ${err.message}`);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Data Induk Siswa &amp; Rombel</h2>
          <p className="text-sm text-slate-500">
            Total {totalCount} data siswa ditemukan. Klik ikon mata untuk melihat 5 tab detail siswa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            Impor Nilai Excel
          </button>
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            Tambah Siswa
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-12">
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari Nama, NISN, atau NIK..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-10 pr-4 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={rombelFilter}
            onChange={(e) => {
              setRombelFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
          >
            <option value="">Semua Rombel</option>
            {rombels.map((r) => (
              <option key={r.id} value={r.name}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
          >
            <option value="">Semua Status</option>
            {STUDENT_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex h-56 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
          </div>
        ) : students.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="Belum ada data siswa"
              description="Tambahkan siswa secara manual atau jalankan skrip dapodik-bridge/sync.js untuk menarik data dari Dapodik."
              action={
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Siswa Pertama
                </button>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Nama Siswa</th>
                    <th className="px-4 py-3">NIS / NISN</th>
                    <th className="px-4 py-3">JK</th>
                    <th className="px-4 py-3">Rombel</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => {
                    const st = STUDENT_STATUS_MAP[s.status] || {
                      label: s.status,
                      badge: 'bg-slate-100 text-slate-700 border-slate-200',
                    };
                    return (
                      <tr key={s.id} className="transition hover:bg-slate-50/80">
                        <td className="px-5 py-3.5">
                          <Link
                            to={`/students/${s.id}`}
                            className="font-semibold text-slate-900 hover:text-brand-600"
                          >
                            {s.full_name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            NIK: {s.nik || '-'}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-700">
                          <div>{s.nis || '-'}</div>
                          <div className="text-slate-500">{s.nisn || '-'}</div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">{s.gender}</td>
                        <td className="px-4 py-3.5 font-medium text-slate-800">
                          {s.current_rombel_name || '-'}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st.badge}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              to={`/students/${s.id}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-600"
                              title="Lihat Detail Siswa"
                            >
                              <Eye className="h-4 w-4" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-600"
                              title="Edit Data Siswa"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(s)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              title="Hapus Siswa"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 py-3 text-xs text-slate-600 sm:flex-row">
              <span>
                Halaman <strong>{page}</strong> dari <strong>{totalPages}</strong> ({totalCount} siswa)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Student Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
        size="xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              form="student-form"
              disabled={saving}
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Data'}
            </button>
          </>
        }
      >
        <form id="student-form" onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Lengkap *</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">NIS / NIPD</label>
            <input
              type="text"
              value={form.nis}
              onChange={(e) => setForm({ ...form, nis: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">NISN</label>
            <input
              type="text"
              value={form.nisn}
              onChange={(e) => setForm({ ...form, nisn: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">NIK</label>
            <input
              type="text"
              value={form.nik}
              onChange={(e) => setForm({ ...form, nik: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis Kelamin</label>
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            >
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Tempat Lahir</label>
            <input
              type="text"
              value={form.birth_place}
              onChange={(e) => setForm({ ...form, birth_place: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Lahir</label>
            <input
              type="date"
              value={form.birth_date}
              onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Rombel / Kelas</label>
            <select
              value={form.current_rombel_id}
              onChange={(e) => handleRombelChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            >
              <option value="">-- Pilih Rombel --</option>
              {rombels.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Status Siswa</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            >
              {STUDENT_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Ayah</label>
            <input
              type="text"
              value={form.father_name}
              onChange={(e) => setForm({ ...form, father_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Ibu</label>
            <input
              type="text"
              value={form.mother_name}
              onChange={(e) => setForm({ ...form, mother_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Alamat</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              id="pip-check"
              type="checkbox"
              checked={form.pip_eligible}
              onChange={(e) => setForm({ ...form, pip_eligible: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <label htmlFor="pip-check" className="text-sm font-medium text-slate-700">
              Terdaftar Layak PIP
            </label>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nomor KIP (opsional)</label>
            <input
              type="text"
              value={form.kip_number}
              onChange={(e) => setForm({ ...form, kip_number: e.target.value })}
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
        title="Hapus Data Siswa"
        message={`Apakah Anda yakin ingin menghapus data siswa "${deleteTarget?.full_name}"? Riwayat rombel, nilai rapor, dan prestasinya juga akan terhapus.`}
      />

      <ReportGradesImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={loadStudents}
      />
    </div>
  );
}
