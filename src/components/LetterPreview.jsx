import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { formatDateID, formatTTL, formatAddress, getParentName } from '../lib/formatters.js';

export default function LetterPreview({
  school,
  student,
  letterNumber,
  letterTitle,
  openingText,
  renderedBody,
  closingText,
  issuedDate,
  verificationToken,
  paperSize = 'A4',
  showBiodataBlock = true,
}) {
  const verifyUrl = `${window.location.origin}${window.location.pathname}#/verify/${verificationToken || 'preview'}`;
  const sheetClass = paperSize === 'F4' ? 'print-sheet-f4' : 'print-sheet-a4';

  const bodyParagraphs = String(renderedBody || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className={`print-sheet ${sheetClass} mx-auto rounded-lg border border-slate-300 shadow-lg`}>
      {/* KOP SURAT */}
      <div className="flex items-center gap-4 border-b-[3px] border-double border-slate-900 pb-3">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center">
          {school?.logo_url ? (
            <img
              src={school.logo_url}
              alt="Logo Sekolah"
              className="h-20 w-20 object-contain"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-slate-800 text-center text-[10px] font-bold leading-tight text-slate-700">
              LOGO
              <br />
              SEKOLAH
            </div>
          )}
        </div>

        <div className="flex-1 text-center leading-tight">
          <p className="text-[13px] font-semibold uppercase tracking-wide">
            {school?.government_name || 'PEMERINTAH KABUPATEN LOMBOK TIMUR'}
          </p>
          <p className="text-[13px] font-semibold uppercase tracking-wide">
            {school?.department_name || 'DINAS PENDIDIKAN DAN KEBUDAYAAN'}
          </p>
          <p className="mt-0.5 text-[20px] font-bold uppercase tracking-wider">
            {school?.school_name || 'SD NEGERI 4 DANGER'}
          </p>
          <p className="mt-1 text-[11px] text-slate-700">
            NPSN: {school?.npsn || '-'} • {school?.address || '-'}
            {school?.postal_code ? ` (${school.postal_code})` : ''}
          </p>
          {(school?.email || school?.phone) && (
            <p className="text-[11px] text-slate-700">
              {[school?.phone ? `Telp: ${school.phone}` : '', school?.email ? `Email: ${school.email}` : '']
                .filter(Boolean)
                .join(' • ')}
            </p>
          )}
        </div>

        {/* Spacer agar teks kop surat tepat di tengah */}
        <div className="hidden h-20 w-16 shrink-0 sm:block" />
      </div>

      {/* JUDUL & NOMOR SURAT */}
      <div className="mt-7 text-center">
        <h2 className="inline-block border-b-2 border-slate-900 pb-0.5 text-[16px] font-bold uppercase tracking-wide">
          {letterTitle || 'SURAT KETERANGAN'}
        </h2>
        <p className="mt-1.5 text-[13px]">
          Nomor: <span className="font-semibold">{letterNumber || '-'}</span>
        </p>
      </div>

      {/* PEMBUKA */}
      <div className="mt-6 text-[13.5px] leading-relaxed">
        <p className="text-justify">{openingText}</p>
      </div>

      {/* BIODATA SISWA */}
      {showBiodataBlock && student && (
        <div className="my-4 pl-6 text-[13.5px]">
          <table className="w-full border-collapse">
            <tbody>
              <tr>
                <td className="w-44 py-0.5 align-top">Nama Lengkap</td>
                <td className="w-4 py-0.5 align-top">:</td>
                <td className="py-0.5 font-bold uppercase">{student.full_name || '-'}</td>
              </tr>
              <tr>
                <td className="py-0.5 align-top">NIS / NISN</td>
                <td className="py-0.5 align-top">:</td>
                <td className="py-0.5">
                  {student.nis || '-'} / {student.nisn || '-'}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 align-top">Tempat, Tanggal Lahir</td>
                <td className="py-0.5 align-top">:</td>
                <td className="py-0.5">{formatTTL(student.birth_place, student.birth_date)}</td>
              </tr>
              <tr>
                <td className="py-0.5 align-top">Jenis Kelamin</td>
                <td className="py-0.5 align-top">:</td>
                <td className="py-0.5">{student.gender === 'P' ? 'Perempuan' : 'Laki-laki'}</td>
              </tr>
              <tr>
                <td className="py-0.5 align-top">Kelas / Rombel</td>
                <td className="py-0.5 align-top">:</td>
                <td className="py-0.5">{student.current_rombel_name || '-'}</td>
              </tr>
              <tr>
                <td className="py-0.5 align-top">Nama Orang Tua / Wali</td>
                <td className="py-0.5 align-top">:</td>
                <td className="py-0.5">{getParentName(student)}</td>
              </tr>
              <tr>
                <td className="py-0.5 align-top">Alamat</td>
                <td className="py-0.5 align-top">:</td>
                <td className="py-0.5">{formatAddress(student)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* ISI SURAT */}
      <div className="mt-3 space-y-3 text-[13.5px] leading-relaxed">
        {bodyParagraphs.map((para, idx) => (
          <p key={idx} className="whitespace-pre-line text-justify">
            {para}
          </p>
        ))}
        {closingText && <p className="pt-1 text-justify">{closingText}</p>}
      </div>

      {/* TANDA TANGAN & QR CODE VERIFIKASI */}
      <div className="mt-10 flex items-end justify-between gap-6 text-[13px]">
        {/* QR Code */}
        <div className="flex items-center gap-3 rounded-lg border border-slate-300 bg-slate-50/70 p-2.5">
          <QRCodeSVG value={verifyUrl} size={74} level="M" includeMargin={false} />
          <div className="max-w-[175px] font-sans text-[10px] leading-snug text-slate-600">
            <p className="font-bold text-slate-800">Verifikasi Keaslian</p>
            <p className="mt-0.5">Pindai QR Code untuk memeriksa arsip digital resmi surat ini.</p>
            <p className="mt-1 font-mono text-[9.5px] text-slate-500">
              Kode: {verificationToken ? verificationToken.slice(0, 12) : 'DRAFT'}
            </p>
          </div>
        </div>

        {/* Blok Tanda Tangan Kepala Sekolah */}
        <div className="w-64 text-left">
          <p>
            {school?.village || 'Danger'}, {formatDateID(issuedDate)}
          </p>
          <p className="mt-0.5">Kepala {school?.school_name || 'SD Negeri 4 Danger'},</p>
          <div className="h-20" />
          <p className="font-bold underline">{school?.principal_name || 'Nama Kepala Sekolah, S.Pd.'}</p>
          <p>NIP. {school?.principal_nip || '-'}</p>
        </div>
      </div>
    </div>
  );
}
