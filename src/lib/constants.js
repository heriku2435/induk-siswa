export const APP_NAME = 'SIDIS';
export const APP_FULL_NAME = 'Sistem Informasi Data Induk, Prestasi & Administrasi Surat Siswa';
export const SCHOOL_SHORT_NAME = 'SDN 4 Danger';
export const INTERNAL_ADMIN_DOMAIN = 'internal.sdn4danger.sch.id';

export const UNAUTHORIZED_MESSAGE =
  'Akun belajar.id Anda belum terdaftar atau dinonaktifkan. Silakan hubungi Super Admin.';

export const STUDENT_STATUS_OPTIONS = [
  { value: 'aktif', label: 'Aktif', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'mutasi', label: 'Mutasi', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'lulus', label: 'Lulus', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'keluar', label: 'Keluar', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
];

export const STUDENT_STATUS_MAP = Object.fromEntries(
  STUDENT_STATUS_OPTIONS.map((item) => [item.value, item])
);

export const ROLE_OPTIONS = [
  { value: 'operator', label: 'Operator Sekolah', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'kepsek', label: 'Kepala Sekolah', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  { value: 'super_admin', label: 'Super Admin', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
];

export const ROLE_MAP = Object.fromEntries(ROLE_OPTIONS.map((r) => [r.value, r]));

export const ACHIEVEMENT_CATEGORIES = [
  { value: 'akademik', label: 'Akademik' },
  { value: 'non-akademik', label: 'Non-Akademik' },
];

export const ACHIEVEMENT_LEVELS = [
  { value: 'sekolah', label: 'Tingkat Sekolah' },
  { value: 'kecamatan', label: 'Tingkat Kecamatan' },
  { value: 'kabupaten', label: 'Tingkat Kabupaten/Kota' },
  { value: 'provinsi', label: 'Tingkat Provinsi' },
  { value: 'nasional', label: 'Tingkat Nasional' },
  { value: 'internasional', label: 'Tingkat Internasional' },
];

export const LEVEL_MAP = Object.fromEntries(ACHIEVEMENT_LEVELS.map((l) => [l.value, l.label]));

export const LETTER_TYPES = [
  { value: 'aktif_pip', label: 'Surat Aktif (PIP)' },
  { value: 'mutasi_keluar', label: 'Mutasi / Pindah Keluar' },
  { value: 'rekomendasi_pindah', label: 'Rekomendasi Pindah' },
  { value: 'kelakuan_baik', label: 'Surat Keterangan Berkelakuan Baik' },
  { value: 'lainnya', label: 'Surat Keterangan Lainnya' },
];

export const LETTER_TYPE_MAP = Object.fromEntries(LETTER_TYPES.map((t) => [t.value, t.label]));

export const LETTER_PLACEHOLDERS = [
  { key: '{{nama_siswa}}', label: 'Nama lengkap siswa' },
  { key: '{{nisn}}', label: 'NISN siswa' },
  { key: '{{nis}}', label: 'NIS / NIPD siswa' },
  { key: '{{ttl}}', label: 'Tempat, tanggal lahir' },
  { key: '{{kelas}}', label: 'Kelas / Rombel aktif' },
  { key: '{{nama_ortu}}', label: 'Nama orang tua / wali' },
  { key: '{{alamat}}', label: 'Alamat lengkap siswa' },
  { key: '{{sekolah_tujuan}}', label: 'Sekolah tujuan mutasi' },
  { key: '{{nomor_surat}}', label: 'Nomor surat' },
  { key: '{{tanggal_surat}}', label: 'Tanggal terbit surat' },
];

export const SYNC_STATUS_MAP = {
  success: { label: 'Berhasil', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  partial: { label: 'Sebagian', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  failed: { label: 'Gagal', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
  running: { label: 'Berjalan', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
};

export const DEFAULT_SCHOOL_PROFILE = {
  government_name: 'PEMERINTAH KABUPATEN LOMBOK TIMUR',
  department_name: 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
  school_name: 'SD NEGERI 4 DANGER',
  npsn: '50202496',
  address: 'Jl. Raya Danger, Desa Danger, Kec. Masbagik',
  village: 'Danger',
  district: 'Masbagik',
  regency: 'Lombok Timur',
  province: 'Nusa Tenggara Barat',
  postal_code: '83661',
  phone: '',
  email: 'sdn4danger@belajar.id',
  website: '',
  principal_name: 'Nama Kepala Sekolah, S.Pd.',
  principal_nip: '19700101 199501 1 001',
  logo_url: '',
  letter_code_prefix: '421.2',
};

export const DEFAULT_SUBJECTS = [
  'Pendidikan Agama dan Budi Pekerti',
  'Pendidikan Pancasila',
  'Bahasa Indonesia',
  'Matematika',
  'IPAS',
  'Seni dan Budaya',
  'PJOK',
  'Bahasa Inggris',
  'Muatan Lokal',
];
