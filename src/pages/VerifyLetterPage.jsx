import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, XCircle, Loader2, ShieldCheck, GraduationCap, ArrowLeft } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { formatDateID } from '../lib/formatters.js';

export default function VerifyLetterPage() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;

    async function verify() {
      setLoading(true);
      setErrorMsg('');
      if (!isSupabaseConfigured) {
        setErrorMsg('Konfigurasi Supabase belum diatur pada aplikasi ini.');
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase.rpc('verify_letter_by_token', {
          p_token: token || '',
        });
        if (error) throw error;
        if (active) setResult(data);
      } catch (err) {
        if (active) setErrorMsg(err.message || 'Gagal memverifikasi dokumen.');
      } finally {
        if (active) setLoading(false);
      }
    }

    verify();
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50 to-slate-100 px-4 py-10">
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="bg-slate-900 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-300">
                Verifikasi Keaslian Surat
              </p>
              <h1 className="text-base font-bold">SD Negeri 4 Danger</h1>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          {loading ? (
            <div className="flex flex-col items-center py-10">
              <Loader2 className="h-8 w-8 animate-spin text-brand-600" />
              <p className="mt-3 text-sm text-slate-600">Memeriksa arsip digital surat...</p>
            </div>
          ) : errorMsg ? (
            <div className="py-6 text-center">
              <XCircle className="mx-auto h-12 w-12 text-rose-500" />
              <h2 className="mt-3 text-lg font-bold text-slate-900">Verifikasi Gagal</h2>
              <p className="mt-1 text-sm text-slate-600">{errorMsg}</p>
            </div>
          ) : result?.valid ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <h2 className="text-base font-bold text-emerald-900">DOKUMEN ASLI &amp; TERDAFTAR</h2>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    Surat ini tercatat secara resmi dalam sistem arsip digital {result.school_name}.
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4 text-sm">
                <VerifyRow label="Nomor Surat" value={result.letter_number} mono />
                <VerifyRow label="Judul Surat" value={result.letter_title} />
                <VerifyRow label="Nama Siswa" value={result.student_name} />
                <VerifyRow label="NISN" value={result.nisn} mono />
                <VerifyRow label="Kelas" value={result.kelas} />
                <VerifyRow label="Tanggal Terbit" value={formatDateID(result.issued_date)} />
                {result.destination_school && (
                  <VerifyRow label="Sekolah Tujuan" value={result.destination_school} />
                )}
                {result.purpose && <VerifyRow label="Keperluan" value={result.purpose} />}
                <VerifyRow label="Ditandatangani Oleh" value={result.principal_name} />
                <VerifyRow label="NPSN Sekolah" value={result.npsn} mono />
              </dl>

              <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-brand-600" />
                <span>Token Verifikasi:</span>
                <code className="font-mono font-semibold text-slate-700">{token}</code>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center">
              <XCircle className="mx-auto h-14 w-14 text-rose-500" />
              <h2 className="mt-3 text-lg font-bold text-slate-900">Dokumen Tidak Ditemukan</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Kode verifikasi <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">{token}</code> tidak
                terdaftar di arsip resmi SD Negeri 4 Danger.
              </p>
            </div>
          )}

          <div className="mt-6 border-t border-slate-100 pt-4 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Portal SIDIS SDN 4 Danger
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function VerifyRow({ label, value, mono = false }) {
  return (
    <div className="grid grid-cols-5 gap-2 py-2.5">
      <dt className="col-span-2 text-xs font-medium text-slate-500">{label}</dt>
      <dd className={`col-span-3 text-xs font-semibold text-slate-900 ${mono ? 'font-mono' : ''}`}>
        {value || '-'}
      </dd>
    </div>
  );
}
