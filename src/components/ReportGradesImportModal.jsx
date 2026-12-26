import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Download, CheckCircle2, AlertCircle } from 'lucide-react';
import Modal from './ui/Modal.jsx';
import { supabase } from '../lib/supabase.js';
import { downloadGradesTemplate, getPredicateFromScore } from '../lib/formatters.js';
import { useToast } from '../context/ToastContext.jsx';

export default function ReportGradesImportModal({ open, onClose, student, onImported }) {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [parseError, setParseError] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError('');
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json(ws, { defval: '' });

      if (!raw.length) {
        setParseError('File Excel kosong atau tidak memiliki baris data.');
        setRows([]);
        return;
      }

      const parsed = raw
        .map((r) => {
          const finalScore = Number(r.nilai_akhir ?? r.final_score ?? r.nilai ?? 0);
          const knowledge = r.nilai_pengetahuan !== '' ? Number(r.nilai_pengetahuan ?? r.knowledge_score) : null;
          const skill = r.nilai_keterampilan !== '' ? Number(r.nilai_keterampilan ?? r.skill_score) : null;
          const semRaw = String(r.semester || 'Genap').trim();
          return {
            nisn: String(r.nisn || student?.nisn || '').trim(),
            academic_year_label: String(r.tahun_ajaran || r.academic_year_label || '2025/2026').trim(),
            semester: semRaw.toLowerCase().startsWith('gan') ? 'Ganjil' : 'Genap',
            grade_level: Math.min(6, Math.max(1, Number(r.tingkat || r.grade_level || 1))),
            subject_name: String(r.mata_pelajaran || r.subject_name || '').trim(),
            knowledge_score: Number.isNaN(knowledge) ? null : knowledge,
            skill_score: Number.isNaN(skill) ? null : skill,
            final_score: Number.isNaN(finalScore) ? 0 : finalScore,
            predicate: String(r.predikat || r.predicate || getPredicateFromScore(finalScore)).trim(),
            notes: String(r.catatan || r.notes || '').trim(),
          };
        })
        .filter((r) => r.subject_name);

      if (!parsed.length) {
        setParseError('Kolom `mata_pelajaran` tidak ditemukan atau seluruh baris kosong.');
        setRows([]);
        return;
      }

      setRows(parsed);
    } catch (err) {
      setParseError(`Gagal membaca file Excel: ${err.message}`);
      setRows([]);
    }
  };

  const handleImport = async () => {
    if (!rows.length) return;
    setImporting(true);

    try {
      let payload = [];

      if (student?.id) {
        payload = rows.map((r) => ({
          student_id: student.id,
          academic_year_label: r.academic_year_label,
          semester: r.semester,
          grade_level: r.grade_level,
          subject_name: r.subject_name,
          knowledge_score: r.knowledge_score,
          skill_score: r.skill_score,
          final_score: r.final_score,
          predicate: r.predicate,
          notes: r.notes,
          source: 'excel_import',
        }));
      } else {
        // Impor massal berdasarkan kolom NISN
        const uniqueNisns = [...new Set(rows.map((r) => r.nisn).filter(Boolean))];
        const { data: matchedStudents, error: findErr } = await supabase
          .from('students')
          .select('id, nisn')
          .in('nisn', uniqueNisns);

        if (findErr) throw findErr;
        const nisnMap = new Map((matchedStudents || []).map((s) => [s.nisn, s.id]));

        payload = rows
          .map((r) => {
            const sid = nisnMap.get(r.nisn);
            if (!sid) return null;
            return {
              student_id: sid,
              academic_year_label: r.academic_year_label,
              semester: r.semester,
              grade_level: r.grade_level,
              subject_name: r.subject_name,
              knowledge_score: r.knowledge_score,
              skill_score: r.skill_score,
              final_score: r.final_score,
              predicate: r.predicate,
              notes: r.notes,
              source: 'excel_import',
            };
          })
          .filter(Boolean);

        if (!payload.length) {
          throw new Error('Tidak ada NISN pada file Excel yang cocok dengan data siswa di database.');
        }
      }

      const { error } = await supabase
        .from('report_grades')
        .upsert(payload, { onConflict: 'student_id,academic_year_label,semester,subject_name' });

      if (error) throw error;

      toast.success(`Berhasil mengimpor ${payload.length} baris nilai rapor.`);
      setRows([]);
      setFileName('');
      onImported?.();
      onClose();
    } catch (err) {
      toast.error(`Impor gagal: ${err.message}`);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={student ? `Impor Nilai Rapor — ${student.full_name}` : 'Impor Massal Nilai Rapor (.xlsx)'}
      subtitle="Fitur fallback SheetJS untuk mengimpor atau melengkapi jejak nilai rapor per semester."
      size="xl"
      footer={
        <>
          <button
            type="button"
            onClick={downloadGradesTemplate}
            className="mr-auto inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Unduh Template Excel
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={!rows.length || importing}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {importing ? 'Mengimpor...' : `Simpan ${rows.length} Baris Nilai`}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-brand-400 hover:bg-brand-50/40">
          <Upload className="h-8 w-8 text-brand-600" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            {fileName || 'Klik untuk memilih file Excel (.xlsx / .xls)'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Kolom wajib: <code>tahun_ajaran</code>, <code>semester</code>, <code>tingkat</code>,{' '}
            <code>mata_pelajaran</code>, <code>nilai_akhir</code>
            {!student && (
              <>
                , <code>nisn</code>
              </>
            )}
          </p>
          <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFileChange} />
        </label>

        {parseError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {rows.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <div className="bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600">
              Pratinjau Data ({rows.length} baris siap diimpor)
            </div>
            <div className="max-h-64 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-slate-600">
                  <tr>
                    {!student && <th className="px-3 py-2">NISN</th>}
                    <th className="px-3 py-2">TA / Smt</th>
                    <th className="px-3 py-2">Kls</th>
                    <th className="px-3 py-2">Mata Pelajaran</th>
                    <th className="px-3 py-2 text-right">Peng.</th>
                    <th className="px-3 py-2 text-right">Ket.</th>
                    <th className="px-3 py-2 text-right">Akhir</th>
                    <th className="px-3 py-2 text-center">Pred.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, 50).map((r, i) => (
                    <tr key={i} className="hover:bg-slate-50">
                      {!student && <td className="px-3 py-2 font-mono">{r.nisn || '-'}</td>}
                      <td className="px-3 py-2">
                        {r.academic_year_label} • {r.semester}
                      </td>
                      <td className="px-3 py-2">{r.grade_level}</td>
                      <td className="px-3 py-2 font-medium text-slate-800">{r.subject_name}</td>
                      <td className="px-3 py-2 text-right">{r.knowledge_score ?? '-'}</td>
                      <td className="px-3 py-2 text-right">{r.skill_score ?? '-'}</td>
                      <td className="px-3 py-2 text-right font-bold">{r.final_score}</td>
                      <td className="px-3 py-2 text-center font-semibold">{r.predicate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
