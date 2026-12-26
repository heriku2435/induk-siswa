import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserMinus,
  School,
  Trophy,
  FileText,
  RefreshCw,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import StatCard from '../components/ui/StatCard.jsx';
import { SimpleBarChart } from '../components/ui/Charts.jsx';
import { formatDateTimeID } from '../lib/formatters.js';
import { SYNC_STATUS_MAP } from '../lib/constants.js';

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    activeStudents: 0,
    mutasiLulusStudents: 0,
    totalRombels: 0,
    totalAchievements: 0,
    totalLetters: 0,
    lastSync: null,
  });
  const [studentsPerRombel, setStudentsPerRombel] = useState([]);
  const [achievementsPerYear, setAchievementsPerYear] = useState([]);
  const [recentLetters, setRecentLetters] = useState([]);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      try {
        const [
          { data: students },
          { count: rombelCount },
          { data: achievements },
          { count: lettersCount },
          { data: latestSync },
          { data: latestLetters },
        ] = await Promise.all([
          supabase.from('students').select('status, current_rombel_name'),
          supabase.from('rombels').select('*', { count: 'exact', head: true }).eq('is_active', true),
          supabase.from('achievements').select('achievement_date'),
          supabase.from('letters').select('*', { count: 'exact', head: true }),
          supabase.from('sync_logs').select('*').order('started_at', { ascending: false }).limit(1),
          supabase
            .from('letters')
            .select('id, letter_number, letter_title, issued_date, snapshot_data')
            .order('created_at', { ascending: false })
            .limit(5),
        ]);

        if (!active) return;

        const studentList = students || [];
        const activeList = studentList.filter((s) => s.status === 'aktif');
        const mutasiLulus = studentList.filter((s) => s.status === 'mutasi' || s.status === 'lulus');

        // Rekap siswa per rombel (siswa aktif)
        const rombelMap = new Map();
        for (const s of activeList) {
          const name = s.current_rombel_name || 'Belum Ada Rombel';
          rombelMap.set(name, (rombelMap.get(name) || 0) + 1);
        }
        const rombelChart = Array.from(rombelMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0], 'id'))
          .map(([label, value]) => ({ label, value }));

        // Rekap prestasi per tahun
        const yearMap = new Map();
        for (const a of achievements || []) {
          const year = a.achievement_date ? String(a.achievement_date).slice(0, 4) : 'Lainnya';
          yearMap.set(year, (yearMap.get(year) || 0) + 1);
        }
        const achChart = Array.from(yearMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([label, value]) => ({ label: `Tahun ${label}`, value }));

        setStats({
          activeStudents: activeList.length,
          mutasiLulusStudents: mutasiLulus.length,
          totalRombels: rombelCount || rombelChart.length,
          totalAchievements: (achievements || []).length,
          totalLetters: lettersCount || 0,
          lastSync: latestSync?.[0] || null,
        });
        setStudentsPerRombel(rombelChart);
        setAchievementsPerYear(achChart);
        setRecentLetters(latestLetters || []);
      } catch (err) {
        console.error('Gagal memuat dashboard:', err);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
      </div>
    );
  }

  const syncMeta = stats.lastSync ? SYNC_STATUS_MAP[stats.lastSync.status] : null;

  return (
    <div className="space-y-6">
      {/* Banner Sambutan */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-700 to-brand-900 p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-200">
              Ringkasan Operasional Sekolah
            </p>
            <h2 className="mt-1 text-xl font-bold sm:text-2xl">
              Dashboard SDN 4 Danger
            </h2>
            <p className="mt-1 text-sm text-brand-100">
              Pantau statistik peserta didik, rombongan belajar, prestasi, dan arsip surat resmi.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/students"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-brand-800 shadow-sm hover:bg-brand-50"
            >
              Data Siswa
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/letters"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
            >
              Buat Surat
            </Link>
          </div>
        </div>
      </div>

      {/* 6 Kartu Statistik */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total Siswa Aktif"
          value={stats.activeStudents}
          subtitle="Peserta didik berstatus aktif"
          icon={Users}
          color="blue"
        />
        <StatCard
          title="Siswa Mutasi / Lulus"
          value={stats.mutasiLulusStudents}
          subtitle="Arsip siswa pindah dan alumni"
          icon={UserMinus}
          color="amber"
        />
        <StatCard
          title="Total Rombel"
          value={stats.totalRombels}
          subtitle="Rombongan belajar aktif"
          icon={School}
          color="cyan"
        />
        <StatCard
          title="Total Prestasi"
          value={stats.totalAchievements}
          subtitle="Akademik & non-akademik"
          icon={Trophy}
          color="violet"
        />
        <StatCard
          title="Total Surat Diterbitkan"
          value={stats.totalLetters}
          subtitle="Tersimpan dengan QR Code unik"
          icon={FileText}
          color="emerald"
        />
        <StatCard
          title="Sinkronisasi Dapodik Terakhir"
          value={syncMeta ? syncMeta.label : 'Belum Pernah'}
          subtitle={
            stats.lastSync
              ? formatDateTimeID(stats.lastSync.finished_at || stats.lastSync.started_at)
              : 'Jalankan skrip dapodik-bridge/sync.js'
          }
          icon={RefreshCw}
          color={stats.lastSync?.status === 'success' ? 'emerald' : stats.lastSync?.status === 'failed' ? 'rose' : 'slate'}
        />
      </div>

      {/* Grafik */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Siswa Aktif per Rombel</h3>
              <p className="text-xs text-slate-500">Distribusi peserta didik aktif saat ini</p>
            </div>
            <Link to="/students" className="text-xs font-semibold text-brand-600 hover:underline">
              Lihat Semua
            </Link>
          </div>
          <SimpleBarChart
            data={studentsPerRombel}
            colorClass="bg-brand-600"
            emptyText="Belum ada data siswa aktif. Tambahkan siswa atau jalankan sinkronisasi Dapodik."
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Prestasi per Tahun</h3>
              <p className="text-xs text-slate-500">Rekap pencapaian siswa tiap tahun</p>
            </div>
            <Link to="/achievements" className="text-xs font-semibold text-brand-600 hover:underline">
              Kelola Prestasi
            </Link>
          </div>
          <SimpleBarChart
            data={achievementsPerYear}
            colorClass="bg-violet-600"
            emptyText="Belum ada data prestasi tercatat."
          />
        </div>
      </div>

      {/* Surat Terbaru */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Surat Terbaru Diterbitkan</h3>
            <p className="text-xs text-slate-500">5 arsip surat terakhir yang tersimpan di sistem</p>
          </div>
          <Link to="/letters" className="text-xs font-semibold text-brand-600 hover:underline">
            Buka Arsip Surat
          </Link>
        </div>

        {recentLetters.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-400">
            Belum ada surat yang diterbitkan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Nomor Surat</th>
                  <th className="py-2.5 pr-4">Jenis / Judul</th>
                  <th className="py-2.5 pr-4">Nama Siswa</th>
                  <th className="py-2.5">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentLetters.map((letter) => (
                  <tr key={letter.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-800">
                      {letter.letter_number}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{letter.letter_title}</td>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {letter.snapshot_data?.nama_siswa || '-'}
                    </td>
                    <td className="py-3 text-slate-500">{letter.issued_date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
