import React, { useEffect, useState } from 'react';
import { Save, Upload, Loader2, Building2 } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { DEFAULT_SCHOOL_PROFILE } from '../lib/constants.js';
import { useToast } from '../context/ToastContext.jsx';

export default function SettingsPage() {
  const toast = useToast();
  const [form, setForm] = useState(DEFAULT_SCHOOL_PROFILE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data } = await supabase.from('school_profile').select('*').eq('id', 1).maybeSingle();
      if (data) setForm({ ...DEFAULT_SCHOOL_PROFILE, ...data });
      setLoading(false);
    }
    load();
  }, []);

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const ext = file.name.split('.').pop();
      const filePath = `logo/school-logo-${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('school-assets')
        .upload(filePath, file, { upsert: true });
      if (uploadErr) throw uploadErr;

      const { data } = supabase.storage.from('school-assets').getPublicUrl(filePath);
      setForm((prev) => ({ ...prev, logo_url: data.publicUrl }));
      toast.success('Logo berhasil diunggah. Jangan lupa klik Simpan Profil.');
    } catch (err) {
      toast.error(`Gagal mengunggah logo: ${err.message}`);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { error } = await supabase.from('school_profile').upsert({ id: 1, ...form });
      if (error) throw error;
      toast.success('Profil sekolah berhasil disimpan.');
    } catch (err) {
      toast.error(`Gagal menyimpan profil: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
          <Building2 className="h-5 w-5 text-brand-600" />
          Profil Sekolah &amp; Kop Surat
        </h2>
        <p className="text-sm text-slate-500">
          Informasi ini otomatis mengisi Kop Surat dan blok tanda tangan Kepala Sekolah saat cetak surat.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {/* Logo */}
        <div className="flex flex-col items-start gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
            {form.logo_url ? (
              <img src={form.logo_url} alt="Logo Sekolah" className="h-full w-full object-contain p-2" />
            ) : (
              <span className="text-center text-xs font-medium text-slate-400">Belum ada logo</span>
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Logo Sekolah / Pemda</p>
            <p className="text-xs text-slate-500">Format PNG/JPG transparan direkomendasikan.</p>
            <label className="mt-2.5 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              {uploadingLogo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {uploadingLogo ? 'Mengunggah...' : 'Upload Logo Baru'}
              <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
            </label>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Pemerintah Daerah</label>
            <input
              type="text"
              value={form.government_name}
              onChange={(e) => setForm({ ...form, government_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Dinas</label>
            <input
              type="text"
              value={form.department_name}
              onChange={(e) => setForm({ ...form, department_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Sekolah</label>
            <input
              type="text"
              required
              value={form.school_name}
              onChange={(e) => setForm({ ...form, school_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">NPSN</label>
            <input
              type="text"
              required
              value={form.npsn}
              onChange={(e) => setForm({ ...form, npsn: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Alamat Lengkap</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Desa / Lokasi TTD</label>
            <input
              type="text"
              value={form.village}
              onChange={(e) => setForm({ ...form, village: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Kode Pos</label>
            <input
              type="text"
              value={form.postal_code}
              onChange={(e) => setForm({ ...form, postal_code: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email Sekolah</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Telepon Sekolah</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Kepala Sekolah</label>
            <input
              type="text"
              required
              value={form.principal_name}
              onChange={(e) => setForm({ ...form, principal_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">NIP Kepala Sekolah</label>
            <input
              type="text"
              value={form.principal_nip}
              onChange={(e) => setForm({ ...form, principal_nip: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Kode Awalan Nomor Surat</label>
            <input
              type="text"
              value={form.letter_code_prefix}
              onChange={(e) => setForm({ ...form, letter_code_prefix: e.target.value })}
              placeholder="Contoh: 421.2"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Menyimpan...' : 'Simpan Profil Sekolah'}
          </button>
        </div>
      </form>
    </div>
  );
}
