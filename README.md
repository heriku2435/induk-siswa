# Sistem Informasi Data Induk, Prestasi & Administrasi Surat Siswa — SDN 4 Danger

Aplikasi web terpadu berbasis **React, Vite, Tailwind CSS, Lucide Icons, React Router (`HashRouter`), Supabase, QRCode (`qrcode.react`), dan SheetJS (`xlsx`)** untuk mengelola data induk siswa, rombongan belajar, jejak nilai rapor, prestasi beserta scan piagam, serta administrasi surat resmi ber-QR Code verifikasi.

---

## Fitur Utama

1. **Autentikasi & RBAC**
   - Login utama menggunakan **Google OAuth `belajar.id`** (`queryParams: { hd: 'belajar.id' }`).
   - Login **Super Admin** melalui tab khusus dengan pemetaan otomatis `username` → `username@internal.sdn4danger.sch.id`.
   - `AuthGuard` otomatis memeriksa tabel `public.allowed_users` (`is_active = true`). Jika tidak terdaftar atau dinonaktifkan, pengguna langsung di-*sign out* otomatis.
   - Halaman **Manajemen Operator** (khusus `role === 'super_admin'`) untuk CRUD akun `@belajar.id`.
2. **Dashboard**
   - Statistik: Total Siswa Aktif, Siswa Mutasi/Lulus, Total Rombel, Total Prestasi, Total Surat Diterbitkan, dan Status Sinkronisasi Dapodik Terakhir.
   - Grafik distribusi siswa per rombel & prestasi per tahun.
3. **Data Induk Siswa & Rombel**
   - Pencarian (Nama/NISN/NIK), filter rombel, filter status (`aktif`, `mutasi`, `lulus`, `keluar`), pagination, tambah/edit/hapus, dan ekspor Excel.
   - Detail Siswa **5 tab**: Biodata lengkap, Riwayat Rombel per semester, Jejak Nilai Rapor (+ grafik rata-rata), Riwayat Prestasi, dan Riwayat Surat.
   - **Fallback Import Excel (`.xlsx`)** via SheetJS untuk mengimpor/melengkapi nilai rapor (lengkap dengan unduh template Excel).
4. **Manajemen Prestasi Siswa**
   - CRUD prestasi akademik/non-akademik, unggah scan piagam ke bucket `certificates`, dan ekspor rekap ke Excel.
5. **Administrasi Surat Siswa**
   - 5 jenis surat: Aktif (PIP), Mutasi/Pindah Keluar, Rekomendasi Pindah, Berkelakuan Baik, dan Lainnya.
   - Manajemen template dengan placeholder dinamis (`{{nama_siswa}}`, `{{nisn}}`, `{{nis}}`, `{{ttl}}`, `{{kelas}}`, `{{nama_ortu}}`, `{{alamat}}`, `{{sekolah_tujuan}}`, `{{nomor_surat}}`, `{{tanggal_surat}}`).
   - Penomoran otomatis yang bisa diedit manual, pratinjau cetak **A4 / F4** (`@media print` satu halaman rapi), simpan `snapshot_data` JSON permanen, dan QR Code verifikasi publik di **`#/verify/:token`**.
6. **Profil Sekolah & Monitor Sinkronisasi Dapodik**
   - Pengaturan Kop Surat, NPSN, alamat, upload logo (bucket `school-assets`), nama & NIP Kepala Sekolah.
   - Monitoring riwayat sinkronisasi dari tabel `sync_logs`.

---

## Struktur Proyek

```text
sdn4-danger-sis/
├── .github/workflows/deploy.yml   # Auto-deploy GitHub Pages
├── dapodik-bridge/                # Skrip sinkronisasi lokal Dapodik -> Supabase
│   ├── .env.example
│   ├── package.json
│   └── sync.js
├── supabase/
│   └── schema.sql                 # Skema tabel, RLS, fungsi & seed awal
├── src/
│   ├── components/                # Layout, AuthGuard, LetterPreview, Modal, Charts, dll.
│   ├── context/                   # AuthContext, ToastContext
│   ├── lib/                       # supabase.js, constants.js, formatters.js
│   ├── pages/                     # Semua halaman aplikasi
│   ├── App.jsx
│   ├── index.css                  # Tailwind + @media print A4/F4
│   └── main.jsx                   # HashRouter root
├── .env.example
├── index.html
├── package.json
├── tailwind.config.js
└── vite.config.js                 # base: './'
```

---

## 1. Setup Database Supabase

1. Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka menu **SQL Editor → New Query**.
3. Salin seluruh isi file [`supabase/schema.sql`](supabase/schema.sql), lalu klik **Run**.
4. Skrip ini otomatis membuat:
   - Seluruh 12 tabel (`allowed_users`, `user_profiles`, `school_profile`, `academic_years`, `rombels`, `students`, `student_enrollments`, `report_grades`, `achievements`, `letter_templates`, `letters`, `sync_logs`).
   - Fungsi `is_authorized_user()`, `is_super_admin()`, dan RPC publik `verify_letter_by_token()`.
   - Kebijakan **Row Level Security (RLS)** di semua tabel.
   - Bucket Storage **`certificates`** dan **`school-assets`**.
   - Seed akun Super Admin **`bossadmin@internal.sdn4danger.sch.id`**, profil sekolah default, tahun ajaran, dan 5 template surat.

---

## 2. Membuat Akun Super Admin (`bossadmin`) di Supabase Dashboard

Aplikasi ini **tidak menyimpan/hardcode password** di kode frontend. Buat akun login Super Admin langsung di Supabase:

1. Buka **Authentication → Users** di Supabase Dashboard.
2. Klik **Add user → Create new user**.
3. Isi:
   - **Email**: `bossadmin@internal.sdn4danger.sch.id`
   - **Password**: *(buat password kuat pilihan Anda)*
   - Centang **Auto Confirm User**.
4. Klik **Create user**.
5. Saat login di halaman aplikasi, buka tab **Super Admin**, ketik username **`bossadmin`** (tanpa `@` — sistem otomatis memetakan ke `bossadmin@internal.sdn4danger.sch.id`) dan password yang Anda buat.

---

## 3. Setup Google OAuth (`belajar.id`)

### A. Google Cloud Console
1. Buka [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Credentials**.
2. Konfigurasikan **OAuth consent screen** (pilih *External* atau *Internal*, isi nama aplikasi `SIDIS SDN 4 Danger`).
3. Buat **OAuth 2.0 Client ID** bertipe **Web application**.
4. Pada **Authorized redirect URIs**, tambahkan URL callback dari Supabase:
   ```text
   https://<PROJECT-REF>.supabase.co/auth/v1/callback
   ```
5. Salin **Client ID** dan **Client Secret**.

### B. Supabase Dashboard
1. Buka **Authentication → Providers → Google**, lalu aktifkan (*Enable*).
2. Tempel **Client ID** dan **Client Secret**, lalu klik **Save**.
3. Buka **Authentication → URL Configuration**:
   - **Site URL**: URL GitHub Pages Anda (mis. `https://username.github.io/sdn4-danger-sis/`) atau `http://localhost:5173/` saat lokal.
   - **Redirect URLs**: Tambahkan URL lokal dan URL GitHub Pages Anda.
4. Setelah login sebagai **Super Admin** (`bossadmin`), buka menu **Manajemen Operator** untuk menambahkan email `@belajar.id` guru/operator/kepsek yang diizinkan masuk.

---

## 4. Menjalankan Secara Lokal

1. Pastikan **Node.js 20+** sudah terpasang.
2. Salin `.env.example` menjadi `.env` lalu isi kredensial Supabase (**anon key**, bukan service role key):
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key-here
   ```
3. Install dependensi dan jalankan dev server:
   ```bash
   npm install
   npm run dev
   ```
4. Untuk build produksi:
   ```bash
   npm run build
   ```

---

## 5. Auto-Deploy ke GitHub Pages

1. Push repositori ke GitHub pada branch `main`.
2. Buka **Settings → Secrets and variables → Actions → New repository secret**, lalu tambahkan:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Buka **Settings → Pages**, pada bagian **Source**, pilih **GitHub Actions**.
4. Setiap push ke branch `main`, workflow `.github/workflows/deploy.yml` akan otomatis membangun dan men-deploy aplikasi.
5. `vite.config.js` sudah menggunakan `base: './'` dan aplikasi memakai `HashRouter`, sehingga aman di semua subpath GitHub Pages.

---

## 6. Menjalankan `dapodik-bridge` (Sinkronisasi Dapodik Lokal)

Jalankan skrip ini di komputer server **Dapodik lokal** (`http://localhost:5774`):

1. Masuk ke folder `dapodik-bridge/`:
   ```bash
   cd dapodik-bridge
   ```
2. Salin `.env.example` menjadi `.env` lalu isi:
   ```env
   SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
   DAPODIK_BASE_URL=http://localhost:5774
   DAPODIK_NPSN=50202496
   DAPODIK_ACCESS_TOKEN=token_web_service_dapodik_anda
   BATCH_SIZE=100
   ```
   > **Keamanan:** Jangan pernah commit `.env` atau menyalin `SUPABASE_SERVICE_ROLE_KEY` ke frontend!
3. Install dependensi dan jalankan sinkronisasi:
   ```bash
   npm install
   npm run sync
   ```
4. Skrip akan menarik `getRombonganBelajar` dan `getPesertaDidik` dari Web Service Dapodik, melakukan batch `upsert` ke Supabase, lalu mencatat statusnya di tabel `sync_logs` (dapat dipantau di menu **Sinkronisasi Dapodik**).
