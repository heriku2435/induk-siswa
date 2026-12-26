import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  User,
  School,
  BookOpen,
  Trophy,
  FileText,
  Upload,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { STUDENT_STATUS_MAP, LEVEL_MAP, LETTER_TYPE_MAP } from '../lib/constants.js';
import { formatDateID, formatTTL, formatAddress } from '../lib/formatters.js';
import { SimpleLineChart } from '../components/ui/Charts.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import ReportGradesImportModal from '../components/ReportGradesImportModal.jsx';

const TABS = [
  { id: 'biodata', label: 'Biodata Lengkap', icon: User },
  { id: 'enrollments', label: 'Riwayat Rombel', icon: School },
  { id: 'grades', label: 'Jejak Nilai Rapor', icon: BookOpen },
  { id: 'achievements', label: 'Riwayat Prestasi', icon: Trophy },
  { id: 'letters', label: 'Riwayat Surat', icon: FileText },
];

export default function StudentDetailPage() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState('biodata');
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [grades, setGrades] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [letters, setLetters] = useState([]);
  const [importOpen, setImportOpen] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: stu },
        { data: enr },
        { data: grd },
        { data: ach },
        { data: ltr },
      ] = await Promise.all([
        supabase.from('students').select('*').eq('id', id).maybeSingle(),
        supabase
          .from('student_enrollments')
          .select('*')
          .eq('student_id', id)
          .order('academic_year_label', { ascending: false })
          .order('semester', { ascending: false }),
        supabase
          .from('report_grades')
          .select('*')
          .eq('student_id', id)
          .order('grade_level', { ascending: true })
          .order('academic_year_label', { ascending: true })
          .order('subject_name', { ascending: true }),
        supabase
          .from('achievements')
          .select('*')
          .eq('student_id', id)
          .order('achievement_date', { ascending: false }),
        supabase
          .from('letters')
          .select('*')
          .eq('student_id', id)
          .order('issued_date', { ascending: false }),
      ]);

      setStudent(stu);
      setEnrollments(enr || []);
      setGrades(grd || []);
      setAchievements(ach || []);
      setLetters(ltr || []);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
      </div>
    );
  }

  if (!student) {
    return (
      <EmptyState
        title="Data siswa tidak ditemukan"
        description="Siswa mungkin telah dihapus atau tautan tidak valid."
        action={
          <Link to="/students" className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
            Kembali ke Data Siswa
          </Link>
        }
      />
    );
  }

  const stMeta = STUDENT_STATUS_MAP[student.status] || {
    label: student.status,
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  // Hitung rata-rata nilai rapor per semester untuk grafik
  const periodMap = new Map();
  for (const g of grades) {
    const key = `${g.academic_year_label} • ${g.semester}`;
    if (!periodMap.has(key)) periodMap.set(key, []);
    periodMap.get(key).push(Number(g.final_score) || 0);
  }
  const averageChartData = Array.from(periodMap.entries()).map(([label, scores]) => ({
    label,
    value: scores.reduce((a, b) => a + b, 0) / scores.length,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <Link
            to="/students"
            className="mt-0.5 rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
            title="Kembali"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{student.full_name}</h2>
              <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stMeta.badge}`}>
                {stMeta.label}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              NISN: <span className="font-mono font-medium text-slate-700">{student.nisn || '-'}</span> •
              Rombel: <span className="font-medium text-slate-700">{student.current_rombel_name || '-'}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            Impor Nilai Excel
          </button>
          <Link
            to={`/letters?studentId=${student.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <FileText className="h-3.5 w-3.5" />
            Terbitkan Surat
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {activeTab === 'biodata' && (
          <div className="grid gap-6 md:grid-cols-2">
            <InfoSection title="Identitas Pribadi">
              <InfoRow label="Nama Lengkap" value={student.full_name} />
              <InfoRow label="NIS / NIPD" value={student.nis} />
              <InfoRow label="NISN" value={student.nisn} />
              <InfoRow label="NIK" value={student.nik} />
              <InfoRow label="Jenis Kelamin" value={student.gender === 'P' ? 'Perempuan' : 'Laki-laki'} />
              <InfoRow label="Tempat, Tanggal Lahir" value={formatTTL(student.birth_place, student.birth_date)} />
              <InfoRow label="Agama" value={student.religion} />
            </InfoSection>

            <InfoSection title="Keluarga & Kontak">
              <InfoRow label="Nama Ayah" value={student.father_name} />
              <InfoRow label="Nama Ibu" value={student.mother_name} />
              <InfoRow label="Nama Wali" value={student.guardian_name} />
              <InfoRow label="No. HP Orang Tua" value={student.parent_phone} />
              <InfoRow label="Alamat Lengkap" value={formatAddress(student)} />
              <InfoRow label="Layak PIP" value={student.pip_eligible ? `Ya (KIP: ${student.kip_number || '-'})` : 'Tidak'} />
            </InfoSection>
          </div>
        )}

        {activeTab === 'enrollments' && (
          enrollments.length === 0 ? (
            <EmptyState
              icon={School}
              title="Belum ada riwayat rombel"
              description="Riwayat rombongan belajar per semester akan tampil di sini."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Tahun Ajaran</th>
                    <th className="px-4 py-3">Semester</th>
                    <th className="px-4 py-3">Rombel / Kelas</th>
                    <th className="px-4 py-3">Wali Kelas</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {enrollments.map((en) => (
                    <tr key={en.id}>
                      <td className="px-4 py-3 font-medium">{en.academic_year_label}</td>
                      <td className="px-4 py-3">{en.semester}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{en.rombel_name}</td>
                      <td className="px-4 py-3 text-slate-600">{en.homeroom_teacher || '-'}</td>
                      <td className="px-4 py-3 capitalize">{en.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {activeTab === 'grades' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Grafik Rata-rata Nilai Rapor per Semester</h3>
              <p className="mb-3 text-xs text-slate-500">
                Perkembangan nilai rata-rata peserta didik antar semester.
              </p>
              <SimpleLineChart data={averageChartData} />
            </div>

            {grades.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="Belum ada jejak nilai rapor"
                description="Gunakan tombol Impor Nilai Excel (.xlsx) untuk melengkapi jejak nilai rapor siswa ini."
                action={
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Impor Nilai Excel
                  </button>
                }
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">TA / Semester</th>
                      <th className="px-4 py-2.5">Tingkat</th>
                      <th className="px-4 py-2.5">Mata Pelajaran</th>
                      <th className="px-4 py-2.5 text-right">Peng.</th>
                      <th className="px-4 py-2.5 text-right">Ket.</th>
                      <th className="px-4 py-2.5 text-right">Akhir</th>
                      <th className="px-4 py-2.5 text-center">Pred.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {grades.map((g) => (
                      <tr key={g.id}>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {g.academic_year_label} • {g.semester}
                        </td>
                        <td className="px-4 py-2.5">Kelas {g.grade_level}</td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{g.subject_name}</td>
                        <td className="px-4 py-2.5 text-right">{g.knowledge_score ?? '-'}</td>
                        <td className="px-4 py-2.5 text-right">{g.skill_score ?? '-'}</td>
                        <td className="px-4 py-2.5 text-right font-bold text-slate-900">{g.final_score}</td>
                        <td className="px-4 py-2.5 text-center font-semibold text-brand-700">{g.predicate || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'achievements' && (
          achievements.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title="Belum ada prestasi tercatat"
              description="Tambahkan prestasi siswa melalui menu Prestasi Siswa."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {achievements.map((a) => (
                <div key={a.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-violet-700">
                        {a.category} • {LEVEL_MAP[a.level] || a.level}
                      </span>
                      <h4 className="mt-2 font-bold text-slate-900">{a.title}</h4>
                      <p className="text-xs text-slate-600">
                        {a.rank_achieved} • {a.organizer || '-'}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">{formatDateID(a.achievement_date)}</p>
                    </div>
                    {a.certificate_url && (
                      <a
                        href={a.certificate_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-brand-600 hover:bg-brand-50"
                      >
                        Piagam
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {activeTab === 'letters' && (
          letters.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Belum ada surat diterbitkan"
              description="Terbitkan surat resmi untuk siswa ini melalui menu Administrasi Surat."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Nomor Surat</th>
                    <th className="px-4 py-3">Jenis</th>
                    <th className="px-4 py-3">Tanggal Terbit</th>
                    <th className="px-4 py-3">Verifikasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {letters.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                        {l.letter_number}
                      </td>
                      <td className="px-4 py-3">{LETTER_TYPE_MAP[l.letter_type] || l.letter_title}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDateID(l.issued_date)}</td>
                      <td className="px-4 py-3">
                        <Link
                          to={`/verify/${l.verification_token}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                        >
                          Cek QR
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      <ReportGradesImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        student={student}
        onImported={loadAll}
      />
    </div>
  );
}

function InfoSection({ title, children }) {
  return (
    <div>
      <h3 className="mb-3 border-b border-slate-200 pb-2 text-sm font-bold text-slate-900">
        {title}
      </h3>
      <dl className="divide-y divide-slate-100 text-sm">{children}</dl>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-2.5">
      <dt className="text-slate-500">{label}</dt>
      <dd className="col-span-2 font-medium text-slate-900">{value || '-'}</dd>
    </div>
  );
}
