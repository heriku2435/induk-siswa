import * as XLSX from 'xlsx';

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function formatDateID(value) {
  if (!value) return '-';
  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return String(value);
  return `${date.getDate()} ${MONTHS_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateTimeID(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${date.getDate()} ${MONTHS_ID[date.getMonth()]} ${date.getFullYear()}, ${hh}:${mm} WITA`;
}

export function formatTTL(place, dateValue) {
  const cleanPlace = (place || '').trim();
  const formattedDate = dateValue ? formatDateID(dateValue) : '';
  if (cleanPlace && formattedDate) return `${cleanPlace}, ${formattedDate}`;
  return cleanPlace || formattedDate || '-';
}

export function formatAddress(student) {
  if (!student) return '-';
  const parts = [
    student.address,
    student.rt_rw ? `RT/RW ${student.rt_rw}` : '',
    student.village ? `Desa ${student.village}` : '',
    student.district ? `Kec. ${student.district}` : '',
    student.postal_code,
  ].filter(Boolean);
  return parts.join(', ') || '-';
}

export function getParentName(student) {
  if (!student) return '-';
  return student.father_name || student.mother_name || student.guardian_name || '-';
}

export function generateLetterNumber({ prefix = '421.2', sequence = 1, issuedDate, schoolCode = 'SDN.4' }) {
  const date = issuedDate ? new Date(`${issuedDate}T00:00:00`) : new Date();
  const seq = String(sequence).padStart(3, '0');
  const month = ROMAN_MONTHS[date.getMonth()] || 'I';
  const year = date.getFullYear();
  return `${prefix} / ${seq} / ${schoolCode} / ${month} / ${year}`;
}

export function buildLetterVariables({
  student,
  letterNumber,
  issuedDate,
  destinationSchool,
}) {
  return {
    nama_siswa: student?.full_name || '-',
    nisn: student?.nisn || '-',
    nis: student?.nis || '-',
    ttl: formatTTL(student?.birth_place, student?.birth_date),
    kelas: student?.current_rombel_name || '-',
    nama_ortu: getParentName(student),
    alamat: formatAddress(student),
    sekolah_tujuan: destinationSchool || student?.destination_school || '-',
    nomor_surat: letterNumber || '-',
    tanggal_surat: formatDateID(issuedDate),
  };
}

export function renderTemplate(templateText, variables = {}) {
  if (!templateText) return '';
  return templateText.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_, key) => {
    const k = key.toLowerCase();
    return variables[k] !== undefined && variables[k] !== '' ? String(variables[k]) : '-';
  });
}

export function generateVerificationToken() {
  const arr = new Uint8Array(12);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i += 1) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function exportJsonToExcel(rows, filename, sheetName = 'Data') {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function downloadGradesTemplate() {
  const sample = [
    {
      nisn: '0123456789',
      tahun_ajaran: '2025/2026',
      semester: 'Genap',
      tingkat: 6,
      mata_pelajaran: 'Matematika',
      nilai_pengetahuan: 88,
      nilai_keterampilan: 90,
      nilai_akhir: 89,
      predikat: 'B',
      catatan: 'Baik dalam pemecahan masalah',
    },
    {
      nisn: '0123456789',
      tahun_ajaran: '2025/2026',
      semester: 'Genap',
      tingkat: 6,
      mata_pelajaran: 'Bahasa Indonesia',
      nilai_pengetahuan: 92,
      nilai_keterampilan: 91,
      nilai_akhir: 92,
      predikat: 'A',
      catatan: 'Sangat baik dalam membaca pemahaman',
    },
  ];
  exportJsonToExcel(sample, 'template_impor_nilai_rapor.xlsx', 'NilaiRapor');
}

export function getPredicateFromScore(score) {
  const n = Number(score);
  if (Number.isNaN(n)) return '';
  if (n >= 90) return 'A';
  if (n >= 80) return 'B';
  if (n >= 70) return 'C';
  return 'D';
}

export function todayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 10);
}
