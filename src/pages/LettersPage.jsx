import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  FileText,
  Printer,
  Save,
  History,
  Settings2,
  ExternalLink,
  Loader2,
  Copy,
  Check,
} from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import {
  LETTER_TYPES,
  LETTER_TYPE_MAP,
  LETTER_PLACEHOLDERS,
  DEFAULT_SCHOOL_PROFILE,
} from '../lib/constants.js';
import {
  buildLetterVariables,
  renderTemplate,
  generateLetterNumber,
  generateVerificationToken,
  formatDateID,
  todayISO,
} from '../lib/formatters.js';
import LetterPreview from '../components/LetterPreview.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LettersPage() {
  const toast = useToast();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const preselectStudentId = searchParams.get('studentId') || '';

  const [tab, setTab] = useState('compose'); // 'compose' | 'archive' | 'templates'
  const [loading, setLoading] = useState(true);
  const [school, setSchool] = useState(DEFAULT_SCHOOL_PROFILE);
  const [students, setStudents] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [letters, setLetters] = useState([]);

  // Compose state
  const [letterType, setLetterType] = useState('aktif_pip');
  const [studentId, setStudentId] = useState(preselectStudentId);
  const [letterNumber, setLetterNumber] = useState('');
  const [issuedDate, setIssuedDate] = useState(todayISO());
  const [destinationSchool, setDestinationSchool] = useState('');
  const [purpose, setPurpose] = useState('');
  const [paperSize, setPaperSize] = useState('A4');
  const [customBody, setCustomBody] = useState('');
  const [verificationToken, setVerificationToken] = useState(() => generateVerificationToken());
  const [saving, setSaving] = useState(false);
  const [savedLetterId, setSavedLetterId] = useState(null);

  // Template edit state
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [templateDraft, setTemplateDraft] = useState(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: sp }, { data: stu }, { data: tpl }, { data: ltr }] = await Promise.all([
        supabase.from('school_profile').select('*').eq('id', 1).maybeSingle(),
        supabase.from('students').select('*').order('full_name', { ascending: true }),
        supabase.from('letter_templates').select('*').order('letter_type', { ascending: true }),
        supabase.from('letters').select('*').order('created_at', { ascending: false }).limit(100),
      ]);

      const activeSchool = sp || DEFAULT_SCHOOL_PROFILE;
      const tplList = tpl || [];
      const ltrList = ltr || [];

      setSchool(activeSchool);
      setStudents(stu || []);
      setTemplates(tplList);
      setLetters(ltrList);

      const currentTpl = tplList.find((t) => t.letter_type === letterType) || tplList[0];
      if (currentTpl) {
        setCustomBody((prev) => prev || currentTpl.body_template);
        setSelectedTemplateId((prev) => prev || currentTpl.id);
        setTemplateDraft((prev) => prev || { ...currentTpl });
      }

      setLetterNumber((prev) =>
        prev ||
        generateLetterNumber({
          prefix: activeSchool.letter_code_prefix || '421.2',
          sequence: ltrList.length + 1,
          issuedDate,
        })
      );
    } catch (err) {
      toast.error(`Gagal memuat modul surat: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [letterType, issuedDate, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.letter_type === letterType) || null,
    [templates, letterType]
  );

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === studentId) || null,
    [students, studentId]
  );

  const handleTypeChange = (nextType) => {
    setLetterType(nextType);
    setSavedLetterId(null);
    setVerificationToken(generateVerificationToken());
    const tpl = templates.find((t) => t.letter_type === nextType);
    if (tpl) {
      setCustomBody(tpl.body_template);
      setLetterNumber(
        generateLetterNumber({
          prefix: tpl.code_classification || school.letter_code_prefix || '421.2',
          sequence: letters.length + 1,
          issuedDate,
        })
      );
    }
  };

  const variables = useMemo(
    () =>
      buildLetterVariables({
        student: selectedStudent,
        letterNumber,
        issuedDate,
        destinationSchool,
      }),
    [selectedStudent, letterNumber, issuedDate, destinationSchool]
  );

  const renderedBody = useMemo(
    () => renderTemplate(customBody || activeTemplate?.body_template || '', variables),
    [customBody, activeTemplate, variables]
  );

  const saveLetterToArchive = async () => {
    if (!selectedStudent) {
      toast.error('Pilih siswa terlebih dahulu sebelum menyimpan surat.');
      return false;
    }
    if (!letterNumber.trim()) {
      toast.error('Nomor surat wajib diisi.');
      return false;
    }

    setSaving(true);
    try {
      const token = verificationToken || generateVerificationToken();
      const snapshot = {
        ...variables,
        school: {
          school_name: school.school_name,
          government_name: school.government_name,
          department_name: school.department_name,
          npsn: school.npsn,
          address: school.address,
          village: school.village,
          principal_name: school.principal_name,
          principal_nip: school.principal_nip,
          logo_url: school.logo_url,
        },
        opening_text: activeTemplate?.opening_text || '',
        rendered_body: renderedBody,
        closing_text: activeTemplate?.closing_text || '',
        paper_size: paperSize,
      };

      const { data, error } = await supabase
        .from('letters')
        .insert({
          student_id: selectedStudent.id,
          template_id: activeTemplate?.id || null,
          letter_type: letterType,
          letter_number: letterNumber.trim(),
          letter_title: activeTemplate?.subject_line || LETTER_TYPE_MAP[letterType] || 'SURAT KETERANGAN',
          issued_date: issuedDate,
          purpose: purpose.trim(),
          destination_school: destinationSchool.trim(),
          rendered_content: renderedBody,
          verification_token: token,
          snapshot_data: snapshot,
          paper_size: paperSize,
          created_by: user?.id || null,
        })
        .select()
        .single();

      if (error) throw error;

      setSavedLetterId(data.id);
      setVerificationToken(token);
      setLetters((prev) => [data, ...prev]);
      toast.success('Surat berhasil disimpan ke arsip permanen beserta QR Code verifikasi.');
      return true;
    } catch (err) {
      toast.error(`Gagal menyimpan surat: ${err.message}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndPrint = async () => {
    if (!savedLetterId) {
      const ok = await saveLetterToArchive();
      if (!ok) return;
    }
    setTimeout(() => window.print(), 250);
  };

  const handleResetDraft = () => {
    setSavedLetterId(null);
    setVerificationToken(generateVerificationToken());
    setLetterNumber(
      generateLetterNumber({
        prefix: activeTemplate?.code_classification || school.letter_code_prefix || '421.2',
        sequence: letters.length + 1,
        issuedDate,
      })
    );
  };

  const handleSelectTemplateEdit = (id) => {
    setSelectedTemplateId(id);
    const tpl = templates.find((t) => t.id === id);
    setTemplateDraft(tpl ? { ...tpl } : null);
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!templateDraft?.id) return;
    setSavingTemplate(true);
    try {
      const { error } = await supabase
        .from('letter_templates')
        .update({
          name: templateDraft.name,
          subject_line: templateDraft.subject_line,
          code_classification: templateDraft.code_classification,
          opening_text: templateDraft.opening_text,
          body_template: templateDraft.body_template,
          closing_text: templateDraft.closing_text,
        })
        .eq('id', templateDraft.id);

      if (error) throw error;

      setTemplates((prev) => prev.map((t) => (t.id === templateDraft.id ? { ...templateDraft } : t)));
      if (templateDraft.letter_type === letterType) {
        setCustomBody(templateDraft.body_template);
      }
      toast.success('Template surat berhasil diperbarui.');
    } catch (err) {
      toast.error(`Gagal memperbarui template: ${err.message}`);
    } finally {
      setSavingTemplate(false);
    }
  };

  const copyPlaceholder = (key) => {
    navigator.clipboard?.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1500);
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Administrasi Surat Siswa</h2>
          <p className="text-sm text-slate-500">
            Cetak surat resmi A4/F4 dengan Kop Sekolah, QR Code verifikasi, dan arsip JSON permanen.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
          {[
            { id: 'compose', label: 'Buat Surat', icon: FileText },
            { id: 'archive', label: `Arsip (${letters.length})`, icon: History },
            { id: 'templates', label: 'Template', icon: Settings2 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB: BUAT SURAT */}
      {tab === 'compose' && (
        <div className="grid gap-6 xl:grid-cols-12">
          {/* Form Kontrol (disembunyikan saat print) */}
          <div className="no-print space-y-4 xl:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-4 text-sm font-bold text-slate-900">Pengaturan Surat</h3>
              <div className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis Surat</label>
                  <select
                    value={letterType}
                    onChange={(e) => handleTypeChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
                  >
                    {LETTER_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Pilih Siswa *</label>
                  <select
                    value={studentId}
                    onChange={(e) => {
                      setStudentId(e.target.value);
                      setSavedLetterId(null);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500"
                  >
                    <option value="">-- Pilih Siswa --</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name} ({s.current_rombel_name || '-'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Nomor Surat (otomatis, dapat diedit)
                  </label>
                  <input
                    type="text"
                    value={letterNumber}
                    onChange={(e) => {
                      setLetterNumber(e.target.value);
                      setSavedLetterId(null);
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-brand-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Tanggal Surat</label>
                    <input
                      type="date"
                      value={issuedDate}
                      onChange={(e) => setIssuedDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Ukuran Kertas</label>
                    <select
                      value={paperSize}
                      onChange={(e) => setPaperSize(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-brand-500"
                    >
                      <option value="A4">A4 (210×297 mm)</option>
                      <option value="F4">F4 (215×330 mm)</option>
                    </select>
                  </div>
                </div>

                {(letterType === 'mutasi_keluar' || letterType === 'rekomendasi_pindah') && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Sekolah Tujuan
                    </label>
                    <input
                      type="text"
                      value={destinationSchool}
                      onChange={(e) => setDestinationSchool(e.target.value)}
                      placeholder="Contoh: SDN 1 Masbagik"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Keperluan (catatan arsip)
                  </label>
                  <input
                    type="text"
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="Contoh: Pencairan PIP Tahap 1"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Isi Surat (mendukung placeholder)
                  </label>
                  <textarea
                    rows={5}
                    value={customBody}
                    onChange={(e) => {
                      setCustomBody(e.target.value);
                      setSavedLetterId(null);
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs leading-relaxed outline-none focus:border-brand-500"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    disabled={saving || !selectedStudent}
                    onClick={handleSaveAndPrint}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-50"
                  >
                    <Printer className="h-4 w-4" />
                    {saving ? 'Menyimpan...' : savedLetterId ? 'Cetak Ulang (A4/F4)' : 'Simpan & Cetak Surat'}
                  </button>
                  <button
                    type="button"
                    disabled={saving || !selectedStudent}
                    onClick={saveLetterToArchive}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    Simpan ke Arsip Saja
                  </button>
                  {savedLetterId && (
                    <button
                      type="button"
                      onClick={handleResetDraft}
                      className="text-xs font-semibold text-brand-600 hover:underline"
                    >
                      + Buat Nomor &amp; Surat Baru
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Pratinjau Cetak A4 / F4 */}
          <div className="overflow-x-auto xl:col-span-8">
            <div className="min-w-[210mm] pb-6">
              <LetterPreview
                school={school}
                student={selectedStudent}
                letterNumber={letterNumber}
                letterTitle={activeTemplate?.subject_line || LETTER_TYPE_MAP[letterType]}
                openingText={activeTemplate?.opening_text}
                renderedBody={renderedBody}
                closingText={activeTemplate?.closing_text}
                issuedDate={issuedDate}
                verificationToken={verificationToken}
                paperSize={paperSize}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB: ARSIP */}
      {tab === 'archive' && (
        <div className="no-print overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {letters.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={History}
                title="Belum ada arsip surat"
                description="Setiap surat yang Anda simpan atau cetak akan diarsipkan secara permanen beserta snapshot JSON."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Nomor Surat</th>
                    <th className="px-4 py-3">Jenis / Judul</th>
                    <th className="px-4 py-3">Siswa (Snapshot)</th>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-5 py-3 text-right">Verifikasi QR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {letters.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-800">
                        {l.letter_number}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">{LETTER_TYPE_MAP[l.letter_type] || l.letter_title}</p>
                        {l.purpose && <p className="text-xs text-slate-500">{l.purpose}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-800">{l.snapshot_data?.nama_siswa || '-'}</p>
                        <p className="text-xs text-slate-500">
                          NISN: {l.snapshot_data?.nisn || '-'} • {l.snapshot_data?.kelas || '-'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">{formatDateID(l.issued_date)}</td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          to={`/verify/${l.verification_token}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                        >
                          Buka Verifikasi
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: MANAJEMEN TEMPLATE */}
      {tab === 'templates' && (
        <div className="no-print grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-slate-900">Daftar Template</h3>
              <div className="space-y-1.5">
                {templates.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTemplateEdit(t.id)}
                    className={`w-full rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                      selectedTemplateId === t.id
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="mb-2 text-sm font-bold text-slate-900">Placeholder Dinamis</h3>
              <p className="mb-3 text-xs text-slate-500">Klik untuk menyalin placeholder ke clipboard.</p>
              <div className="space-y-1.5">
                {LETTER_PLACEHOLDERS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => copyPlaceholder(p.key)}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs hover:border-brand-300 hover:bg-brand-50"
                  >
                    <div>
                      <code className="font-semibold text-brand-700">{p.key}</code>
                      <span className="ml-2 text-slate-500">{p.label}</span>
                    </div>
                    {copiedKey === p.key ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            {templateDraft ? (
              <form
                onSubmit={handleSaveTemplate}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <h3 className="text-base font-bold text-slate-900">Edit Template: {templateDraft.name}</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Template</label>
                    <input
                      type="text"
                      value={templateDraft.name}
                      onChange={(e) => setTemplateDraft({ ...templateDraft, name: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Kode Klasifikasi Nomor</label>
                    <input
                      type="text"
                      value={templateDraft.code_classification}
                      onChange={(e) =>
                        setTemplateDraft({ ...templateDraft, code_classification: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Judul Surat (Cetak)</label>
                  <input
                    type="text"
                    value={templateDraft.subject_line}
                    onChange={(e) => setTemplateDraft({ ...templateDraft, subject_line: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Kalimat Pembuka</label>
                  <textarea
                    rows={2}
                    value={templateDraft.opening_text}
                    onChange={(e) => setTemplateDraft({ ...templateDraft, opening_text: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Isi Template</label>
                  <textarea
                    rows={7}
                    value={templateDraft.body_template}
                    onChange={(e) => setTemplateDraft({ ...templateDraft, body_template: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm leading-relaxed outline-none focus:border-brand-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Kalimat Penutup</label>
                  <textarea
                    rows={2}
                    value={templateDraft.closing_text}
                    onChange={(e) => setTemplateDraft({ ...templateDraft, closing_text: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-brand-500"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingTemplate}
                    className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {savingTemplate ? 'Menyimpan...' : 'Simpan Template'}
                  </button>
                </div>
              </form>
            ) : (
              <EmptyState title="Pilih template di sebelah kiri" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
