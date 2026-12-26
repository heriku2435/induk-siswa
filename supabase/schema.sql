-- =============================================================================
-- Sistem Informasi Data Induk, Prestasi & Administrasi Surat Siswa
-- SDN 4 Danger
-- File: supabase/schema.sql
-- =============================================================================
-- Jalankan skrip ini melalui Supabase SQL Editor pada proyek baru Anda.
-- Semua tabel dilindungi dengan Row Level Security (RLS).
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. FUNGSI TRIGGER UPDATED_AT
-- -----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. TABEL: allowed_users (Whitelist Email & RBAC)
-- -----------------------------------------------------------------------------
create table if not exists public.allowed_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  full_name text not null default '',
  role text not null default 'operator' check (role in ('super_admin', 'kepsek', 'operator')),
  is_active boolean not null default true,
  notes text default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_allowed_users_email_lower on public.allowed_users (lower(email));
create trigger trg_allowed_users_updated_at
  before update on public.allowed_users
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 3. FUNGSI OTORISASI: is_authorized_user() & is_super_admin()
-- -----------------------------------------------------------------------------
-- Catatan keamanan:
-- * Menggunakan SECURITY DEFINER agar dapat membaca allowed_users tanpa rekursi RLS.
-- * search_path dikunci ke '' untuk mencegah search_path hijacking.
-- * Memeriksa auth.uid() IS NOT NULL dan email dari JWT (bukan user_metadata).
create or replace function public.is_authorized_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and exists (
      select 1
      from public.allowed_users au
      where lower(au.email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
        and au.is_active = true
    );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and exists (
      select 1
      from public.allowed_users au
      where lower(au.email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
        and au.role = 'super_admin'
        and au.is_active = true
    );
$$;

-- -----------------------------------------------------------------------------
-- 4. TABEL: user_profiles
-- -----------------------------------------------------------------------------
create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  nip text default '',
  avatar_url text default '',
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 5. TABEL: school_profile (Kop Surat & Identitas Sekolah)
-- -----------------------------------------------------------------------------
create table if not exists public.school_profile (
  id integer primary key default 1 check (id = 1),
  government_name text not null default 'PEMERINTAH KABUPATEN LOMBOK TIMUR',
  department_name text not null default 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
  school_name text not null default 'SD NEGERI 4 DANGER',
  npsn text not null default '50202496',
  address text not null default 'Jl. Raya Danger, Desa Danger, Kec. Masbagik',
  village text default 'Danger',
  district text default 'Masbagik',
  regency text default 'Lombok Timur',
  province text default 'Nusa Tenggara Barat',
  postal_code text default '83661',
  phone text default '',
  email text default 'sdn4danger@belajar.id',
  website text default '',
  principal_name text not null default 'Nama Kepala Sekolah, S.Pd.',
  principal_nip text not null default '19700101 199501 1 001',
  logo_url text default '',
  letter_code_prefix text not null default '421.2',
  updated_at timestamptz not null default now()
);

create trigger trg_school_profile_updated_at
  before update on public.school_profile
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 6. TABEL: academic_years (Tahun Ajaran & Semester)
-- -----------------------------------------------------------------------------
create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  name text not null, -- contoh: '2025/2026'
  semester text not null check (semester in ('Ganjil', 'Genap')),
  semester_code text not null unique, -- contoh: '20251'
  is_active boolean not null default false,
  start_date date,
  end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_academic_years_updated_at
  before update on public.academic_years
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 7. TABEL: rombels (Rombongan Belajar / Kelas)
-- -----------------------------------------------------------------------------
create table if not exists public.rombels (
  id uuid primary key default gen_random_uuid(),
  dapodik_id text unique,
  name text not null, -- contoh: 'Kelas 6A'
  grade_level integer not null check (grade_level between 1 and 6),
  academic_year_id uuid references public.academic_years (id) on delete set null,
  semester_code text default '',
  homeroom_teacher text default '',
  homeroom_nip text default '',
  curriculum text default 'Kurikulum Merdeka',
  room_name text default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_rombels_grade_level on public.rombels (grade_level);
create index if not exists idx_rombels_academic_year_id on public.rombels (academic_year_id);
create trigger trg_rombels_updated_at
  before update on public.rombels
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 8. TABEL: students (Data Induk Siswa)
-- -----------------------------------------------------------------------------
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  dapodik_id text unique,
  nis text default '',
  nisn text unique,
  nik text default '',
  full_name text not null,
  gender text not null default 'L' check (gender in ('L', 'P')),
  birth_place text default '',
  birth_date date,
  religion text default 'Islam',
  address text default '',
  rt_rw text default '',
  village text default '',
  district text default '',
  postal_code text default '',
  phone text default '',
  father_name text default '',
  father_job text default '',
  mother_name text default '',
  mother_job text default '',
  guardian_name text default '',
  parent_phone text default '',
  current_rombel_id uuid references public.rombels (id) on delete set null,
  current_rombel_name text default '',
  status text not null default 'aktif' check (status in ('aktif', 'mutasi', 'lulus', 'keluar')),
  entry_date date,
  exit_date date,
  destination_school text default '',
  pip_eligible boolean not null default false,
  kip_number text default '',
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_students_full_name on public.students (full_name);
create index if not exists idx_students_nisn on public.students (nisn);
create index if not exists idx_students_nik on public.students (nik);
create index if not exists idx_students_status on public.students (status);
create index if not exists idx_students_current_rombel_id on public.students (current_rombel_id);
create trigger trg_students_updated_at
  before update on public.students
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 9. TABEL: student_enrollments (Riwayat Rombel per Semester)
-- -----------------------------------------------------------------------------
create table if not exists public.student_enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  rombel_id uuid references public.rombels (id) on delete set null,
  academic_year_id uuid references public.academic_years (id) on delete set null,
  academic_year_label text not null default '',
  semester text not null default 'Ganjil' check (semester in ('Ganjil', 'Genap')),
  rombel_name text not null default '',
  grade_level integer check (grade_level between 1 and 6),
  homeroom_teacher text default '',
  status text not null default 'aktif' check (status in ('aktif', 'naik_kelas', 'tinggal_kelas', 'mutasi', 'lulus', 'keluar')),
  notes text default '',
  created_at timestamptz not null default now(),
  unique (student_id, academic_year_label, semester)
);

create index if not exists idx_enrollments_student_id on public.student_enrollments (student_id);
create index if not exists idx_enrollments_rombel_id on public.student_enrollments (rombel_id);

-- -----------------------------------------------------------------------------
-- 10. TABEL: report_grades (Jejak Nilai Rapor per Semester)
-- -----------------------------------------------------------------------------
create table if not exists public.report_grades (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  academic_year_label text not null, -- contoh: '2025/2026'
  semester text not null check (semester in ('Ganjil', 'Genap')),
  grade_level integer not null check (grade_level between 1 and 6),
  subject_name text not null,
  knowledge_score numeric(5, 2) check (knowledge_score between 0 and 100),
  skill_score numeric(5, 2) check (skill_score between 0 and 100),
  final_score numeric(5, 2) not null check (final_score between 0 and 100),
  predicate text default '',
  notes text default '',
  source text not null default 'excel_import' check (source in ('manual', 'excel_import', 'dapodik')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, academic_year_label, semester, subject_name)
);

create index if not exists idx_report_grades_student_id on public.report_grades (student_id);
create index if not exists idx_report_grades_period on public.report_grades (academic_year_label, semester);
create trigger trg_report_grades_updated_at
  before update on public.report_grades
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 11. TABEL: achievements (Manajemen Prestasi Siswa)
-- -----------------------------------------------------------------------------
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  title text not null,
  category text not null default 'akademik' check (category in ('akademik', 'non-akademik')),
  level text not null default 'kecamatan' check (level in ('sekolah', 'kecamatan', 'kabupaten', 'provinsi', 'nasional', 'internasional')),
  rank_achieved text not null default 'Juara 1',
  organizer text default '',
  achievement_date date not null default current_date,
  certificate_url text default '',
  certificate_path text default '',
  description text default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_achievements_student_id on public.achievements (student_id);
create index if not exists idx_achievements_date on public.achievements (achievement_date desc);
create index if not exists idx_achievements_category on public.achievements (category);
create trigger trg_achievements_updated_at
  before update on public.achievements
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 12. TABEL: letter_templates (Template Surat Dinamis)
-- -----------------------------------------------------------------------------
create table if not exists public.letter_templates (
  id uuid primary key default gen_random_uuid(),
  letter_type text not null unique check (letter_type in ('aktif_pip', 'mutasi_keluar', 'rekomendasi_pindah', 'kelakuan_baik', 'lainnya')),
  name text not null,
  subject_line text not null,
  code_classification text not null default '421.2',
  opening_text text not null default 'Yang bertanda tangan di bawah ini, Kepala Sekolah Dasar Negeri 4 Danger menerangkan bahwa:',
  body_template text not null,
  closing_text text not null default 'Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger trg_letter_templates_updated_at
  before update on public.letter_templates
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 13. TABEL: letters (Arsip Permanen Surat Siswa + Snapshot JSON)
-- -----------------------------------------------------------------------------
create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students (id) on delete set null,
  template_id uuid references public.letter_templates (id) on delete set null,
  letter_type text not null check (letter_type in ('aktif_pip', 'mutasi_keluar', 'rekomendasi_pindah', 'kelakuan_baik', 'lainnya')),
  letter_number text not null,
  letter_title text not null,
  issued_date date not null default current_date,
  purpose text default '',
  destination_school text default '',
  rendered_content text not null default '',
  verification_token text not null unique default encode(gen_random_bytes(12), 'hex'),
  snapshot_data jsonb not null default '{}'::jsonb,
  paper_size text not null default 'A4' check (paper_size in ('A4', 'F4')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_letters_student_id on public.letters (student_id);
create index if not exists idx_letters_issued_date on public.letters (issued_date desc);
create index if not exists idx_letters_verification_token on public.letters (verification_token);

-- -----------------------------------------------------------------------------
-- 14. TABEL: sync_logs (Log Sinkronisasi Dapodik)
-- -----------------------------------------------------------------------------
create table if not exists public.sync_logs (
  id uuid primary key default gen_random_uuid(),
  sync_type text not null default 'full' check (sync_type in ('full', 'students', 'rombels', 'manual')),
  status text not null default 'running' check (status in ('running', 'success', 'partial', 'failed')),
  students_fetched integer not null default 0,
  students_upserted integer not null default 0,
  rombels_fetched integer not null default 0,
  rombels_upserted integer not null default 0,
  error_message text default '',
  details jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists idx_sync_logs_started_at on public.sync_logs (started_at desc);

-- -----------------------------------------------------------------------------
-- 15. RPC PUBLIK UNTUK VERIFIKASI QR CODE SURAT (#/verify/:token)
-- -----------------------------------------------------------------------------
-- Hanya mengembalikan field publik non-sensitif (bukan NIK atau data rahasia).
create or replace function public.verify_letter_by_token(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  select jsonb_build_object(
    'valid', true,
    'letter_number', l.letter_number,
    'letter_type', l.letter_type,
    'letter_title', l.letter_title,
    'issued_date', l.issued_date,
    'purpose', l.purpose,
    'destination_school', l.destination_school,
    'verification_token', l.verification_token,
    'student_name', coalesce(l.snapshot_data ->> 'nama_siswa', '-'),
    'nisn', coalesce(l.snapshot_data ->> 'nisn', '-'),
    'kelas', coalesce(l.snapshot_data ->> 'kelas', '-'),
    'school_name', coalesce(l.snapshot_data -> 'school' ->> 'school_name', 'SD NEGERI 4 DANGER'),
    'npsn', coalesce(l.snapshot_data -> 'school' ->> 'npsn', '50202496'),
    'principal_name', coalesce(l.snapshot_data -> 'school' ->> 'principal_name', '-'),
    'principal_nip', coalesce(l.snapshot_data -> 'school' ->> 'principal_nip', '-'),
    'created_at', l.created_at
  )
  into v_result
  from public.letters l
  where l.verification_token = trim(p_token)
  limit 1;

  if v_result is null then
    return jsonb_build_object('valid', false);
  end if;

  return v_result;
end;
$$;

-- Izinkan anon dan authenticated memanggil fungsi verifikasi QR Code
grant execute on function public.verify_letter_by_token(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 16. GRANT & ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  public.allowed_users,
  public.user_profiles,
  public.school_profile,
  public.academic_years,
  public.rombels,
  public.students,
  public.student_enrollments,
  public.report_grades,
  public.achievements,
  public.letter_templates,
  public.letters,
  public.sync_logs
to authenticated;

alter table public.allowed_users enable row level security;
alter table public.user_profiles enable row level security;
alter table public.school_profile enable row level security;
alter table public.academic_years enable row level security;
alter table public.rombels enable row level security;
alter table public.students enable row level security;
alter table public.student_enrollments enable row level security;
alter table public.report_grades enable row level security;
alter table public.achievements enable row level security;
alter table public.letter_templates enable row level security;
alter table public.letters enable row level security;
alter table public.sync_logs enable row level security;

-- allowed_users: user bisa membaca baris miliknya sendiri (untuk AuthGuard),
-- super_admin bisa melakukan CRUD semua baris.
drop policy if exists "allowed_users_select" on public.allowed_users;
create policy "allowed_users_select"
  on public.allowed_users for select
  to authenticated
  using (
    public.is_super_admin()
    or lower(email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
  );

drop policy if exists "allowed_users_insert" on public.allowed_users;
create policy "allowed_users_insert"
  on public.allowed_users for insert
  to authenticated
  with check (public.is_super_admin());

drop policy if exists "allowed_users_update" on public.allowed_users;
create policy "allowed_users_update"
  on public.allowed_users for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "allowed_users_delete" on public.allowed_users;
create policy "allowed_users_delete"
  on public.allowed_users for delete
  to authenticated
  using (public.is_super_admin());

-- user_profiles
drop policy if exists "user_profiles_select" on public.user_profiles;
create policy "user_profiles_select"
  on public.user_profiles for select
  to authenticated
  using (public.is_authorized_user() or (select auth.uid()) = id);

drop policy if exists "user_profiles_insert" on public.user_profiles;
create policy "user_profiles_insert"
  on public.user_profiles for insert
  to authenticated
  with check ((select auth.uid()) = id and public.is_authorized_user());

drop policy if exists "user_profiles_update" on public.user_profiles;
create policy "user_profiles_update"
  on public.user_profiles for update
  to authenticated
  using ((select auth.uid()) = id or public.is_super_admin())
  with check ((select auth.uid()) = id or public.is_super_admin());

-- school_profile
drop policy if exists "school_profile_select" on public.school_profile;
create policy "school_profile_select"
  on public.school_profile for select
  to authenticated
  using (public.is_authorized_user());

drop policy if exists "school_profile_insert" on public.school_profile;
create policy "school_profile_insert"
  on public.school_profile for insert
  to authenticated
  with check (public.is_authorized_user());

drop policy if exists "school_profile_update" on public.school_profile;
create policy "school_profile_update"
  on public.school_profile for update
  to authenticated
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

-- academic_years
drop policy if exists "academic_years_all_select" on public.academic_years;
create policy "academic_years_all_select"
  on public.academic_years for select
  to authenticated
  using (public.is_authorized_user());

drop policy if exists "academic_years_insert" on public.academic_years;
create policy "academic_years_insert"
  on public.academic_years for insert
  to authenticated
  with check (public.is_authorized_user());

drop policy if exists "academic_years_update" on public.academic_years;
create policy "academic_years_update"
  on public.academic_years for update
  to authenticated
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

drop policy if exists "academic_years_delete" on public.academic_years;
create policy "academic_years_delete"
  on public.academic_years for delete
  to authenticated
  using (public.is_authorized_user());

-- rombels
drop policy if exists "rombels_select" on public.rombels;
create policy "rombels_select"
  on public.rombels for select
  to authenticated
  using (public.is_authorized_user());

drop policy if exists "rombels_insert" on public.rombels;
create policy "rombels_insert"
  on public.rombels for insert
  to authenticated
  with check (public.is_authorized_user());

drop policy if exists "rombels_update" on public.rombels;
create policy "rombels_update"
  on public.rombels for update
  to authenticated
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

drop policy if exists "rombels_delete" on public.rombels;
create policy "rombels_delete"
  on public.rombels for delete
  to authenticated
  using (public.is_authorized_user());

-- students
drop policy if exists "students_select" on public.students;
create policy "students_select"
  on public.students for select
  to authenticated
  using (public.is_authorized_user());

drop policy if exists "students_insert" on public.students;
create policy "students_insert"
  on public.students for insert
  to authenticated
  with check (public.is_authorized_user());

drop policy if exists "students_update" on public.students;
create policy "students_update"
  on public.students for update
  to authenticated
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

drop policy if exists "students_delete" on public.students;
create policy "students_delete"
  on public.students for delete
  to authenticated
  using (public.is_authorized_user());

-- student_enrollments
drop policy if exists "enrollments_select" on public.student_enrollments;
create policy "enrollments_select"
  on public.student_enrollments for select
  to authenticated
  using (public.is_authorized_user());

drop policy if exists "enrollments_insert" on public.student_enrollments;
create policy "enrollments_insert"
  on public.student_enrollments for insert
  to authenticated
  with check (public.is_authorized_user());

drop policy if exists "enrollments_update" on public.student_enrollments;
create policy "enrollments_update"
  on public.student_enrollments for update
  to authenticated
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

drop policy if exists "enrollments_delete" on public.student_enrollments;
create policy "enrollments_delete"
  on public.student_enrollments for delete
  to authenticated
  using (public.is_authorized_user());

-- report_grades
drop policy if exists "report_grades_select" on public.report_grades;
create policy "report_grades_select"
  on public.report_grades for select
  to authenticated
  using (public.is_authorized_user());

drop policy if exists "report_grades_insert" on public.report_grades;
create policy "report_grades_insert"
  on public.report_grades for insert
  to authenticated
  with check (public.is_authorized_user());

drop policy if exists "report_grades_update" on public.report_grades;
create policy "report_grades_update"
  on public.report_grades for update
  to authenticated
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

drop policy if exists "report_grades_delete" on public.report_grades;
create policy "report_grades_delete"
  on public.report_grades for delete
  to authenticated
  using (public.is_authorized_user());

-- achievements
drop policy if exists "achievements_select" on public.achievements;
create policy "achievements_select"
  on public.achievements for select
  to authenticated
  using (public.is_authorized_user());

drop policy if exists "achievements_insert" on public.achievements;
create policy "achievements_insert"
  on public.achievements for insert
  to authenticated
  with check (public.is_authorized_user());

drop policy if exists "achievements_update" on public.achievements;
create policy "achievements_update"
  on public.achievements for update
  to authenticated
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

drop policy if exists "achievements_delete" on public.achievements;
create policy "achievements_delete"
  on public.achievements for delete
  to authenticated
  using (public.is_authorized_user());

-- letter_templates
drop policy if exists "letter_templates_select" on public.letter_templates;
create policy "letter_templates_select"
  on public.letter_templates for select
  to authenticated
  using (public.is_authorized_user());

drop policy if exists "letter_templates_insert" on public.letter_templates;
create policy "letter_templates_insert"
  on public.letter_templates for insert
  to authenticated
  with check (public.is_authorized_user());

drop policy if exists "letter_templates_update" on public.letter_templates;
create policy "letter_templates_update"
  on public.letter_templates for update
  to authenticated
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

drop policy if exists "letter_templates_delete" on public.letter_templates;
create policy "letter_templates_delete"
  on public.letter_templates for delete
  to authenticated
  using (public.is_authorized_user());

-- letters
drop policy if exists "letters_select" on public.letters;
create policy "letters_select"
  on public.letters for select
  to authenticated
  using (public.is_authorized_user());

drop policy if exists "letters_insert" on public.letters;
create policy "letters_insert"
  on public.letters for insert
  to authenticated
  with check (public.is_authorized_user());

drop policy if exists "letters_update" on public.letters;
create policy "letters_update"
  on public.letters for update
  to authenticated
  using (public.is_authorized_user())
  with check (public.is_authorized_user());

drop policy if exists "letters_delete" on public.letters;
create policy "letters_delete"
  on public.letters for delete
  to authenticated
  using (public.is_super_admin());

-- sync_logs (ditulis oleh dapodik-bridge menggunakan SERVICE_ROLE_KEY)
drop policy if exists "sync_logs_select" on public.sync_logs;
create policy "sync_logs_select"
  on public.sync_logs for select
  to authenticated
  using (public.is_authorized_user());

drop policy if exists "sync_logs_insert" on public.sync_logs;
create policy "sync_logs_insert"
  on public.sync_logs for insert
  to authenticated
  with check (public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 17. STORAGE BUCKETS: certificates & school-assets
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('certificates', 'certificates', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('school-assets', 'school-assets', true)
on conflict (id) do nothing;

-- Storage policies (upsert membutuhkan SELECT + INSERT + UPDATE)
drop policy if exists "certificates_select" on storage.objects;
create policy "certificates_select"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'certificates');

drop policy if exists "certificates_insert" on storage.objects;
create policy "certificates_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'certificates' and public.is_authorized_user());

drop policy if exists "certificates_update" on storage.objects;
create policy "certificates_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'certificates' and public.is_authorized_user())
  with check (bucket_id = 'certificates' and public.is_authorized_user());

drop policy if exists "certificates_delete" on storage.objects;
create policy "certificates_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'certificates' and public.is_authorized_user());

drop policy if exists "school_assets_select" on storage.objects;
create policy "school_assets_select"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'school-assets');

drop policy if exists "school_assets_insert" on storage.objects;
create policy "school_assets_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'school-assets' and public.is_authorized_user());

drop policy if exists "school_assets_update" on storage.objects;
create policy "school_assets_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'school-assets' and public.is_authorized_user())
  with check (bucket_id = 'school-assets' and public.is_authorized_user());

drop policy if exists "school_assets_delete" on storage.objects;
create policy "school_assets_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'school-assets' and public.is_authorized_user());

-- -----------------------------------------------------------------------------
-- 18. SEED DATA AWAL
-- -----------------------------------------------------------------------------
-- Daftarkan akun Super Admin internal (buat user-nya di Supabase Dashboard -> Auth)
insert into public.allowed_users (email, full_name, role, is_active, notes)
values (
  'bossadmin@internal.sdn4danger.sch.id',
  'Super Admin SDN 4 Danger',
  'super_admin',
  true,
  'Akun administrator utama bawaan sistem'
)
on conflict (email) do update
set role = 'super_admin', is_active = true;

-- Profil sekolah default
insert into public.school_profile (id)
values (1)
on conflict (id) do nothing;

-- Tahun ajaran default
insert into public.academic_years (name, semester, semester_code, is_active, start_date, end_date)
values
  ('2025/2026', 'Genap', '20252', true, '2026-01-05', '2026-06-20'),
  ('2025/2026', 'Ganjil', '20251', false, '2025-07-14', '2025-12-20')
on conflict (semester_code) do nothing;

-- Template surat default (5 jenis)
insert into public.letter_templates (letter_type, name, subject_line, code_classification, opening_text, body_template, closing_text)
values
  (
    'aktif_pip',
    'Surat Keterangan Aktif Belajar (PIP)',
    'SURAT KETERANGAN AKTIF BELAJAR',
    '421.2',
    'Yang bertanda tangan di bawah ini, Kepala SD Negeri 4 Danger menerangkan dengan sesungguhnya bahwa:',
    'Adalah benar peserta didik yang terdaftar dan aktif mengikuti kegiatan belajar mengajar pada Tahun Pelajaran berjalan di SD Negeri 4 Danger pada {{kelas}}.

Surat keterangan ini diterbitkan untuk keperluan pencairan/administrasi Program Indonesia Pintar (PIP) atas nama peserta didik {{nama_siswa}} (NISN: {{nisn}}).',
    'Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.'
  ),
  (
    'mutasi_keluar',
    'Surat Keterangan Mutasi / Pindah Keluar',
    'SURAT KETERANGAN PINDAH SEKOLAH',
    '421.2',
    'Yang bertanda tangan di bawah ini, Kepala SD Negeri 4 Danger menerangkan bahwa:',
    'Telah mengajukan permohonan pindah sekolah dari SD Negeri 4 Danger ke {{sekolah_tujuan}} atas permintaan orang tua/wali ({{nama_ortu}}).

Yang bersangkutan tercatat terakhir berada di {{kelas}} dan telah menyelesaikan seluruh kewajiban administrasi di sekolah ini.',
    'Demikian surat keterangan pindah sekolah ini dibuat agar dapat digunakan untuk proses administrasi lebih lanjut di sekolah tujuan.'
  ),
  (
    'rekomendasi_pindah',
    'Surat Rekomendasi Pindah Sekolah',
    'SURAT REKOMENDASI PINDAH SEKOLAH',
    '421.2',
    'Yang bertanda tangan di bawah ini, Kepala SD Negeri 4 Danger memberikan rekomendasi pindah sekolah kepada peserta didik:',
    'Berdasarkan permohonan orang tua/wali ({{nama_ortu}}) yang beralamat di {{alamat}}, kami memberikan rekomendasi kepada {{nama_siswa}} (NISN: {{nisn}}) untuk dapat melanjutkan pendidikan di {{sekolah_tujuan}}.

Selama menempuh pendidikan di SD Negeri 4 Danger, yang bersangkutan mengikuti pembelajaran dengan baik pada {{kelas}}.',
    'Demikian surat rekomendasi ini diberikan untuk dipergunakan sebagaimana mestinya.'
  ),
  (
    'kelakuan_baik',
    'Surat Keterangan Berkelakuan Baik',
    'SURAT KETERANGAN BERKELAKUAN BAIK',
    '421.2',
    'Yang bertanda tangan di bawah ini, Kepala SD Negeri 4 Danger menerangkan bahwa:',
    'Berdasarkan pengamatan dan catatan kesiswaan selama menjadi peserta didik di SD Negeri 4 Danger pada {{kelas}}, yang bersangkutan senantiasa menunjukkan sikap disiplin, sopan santun, mematuhi tata tertib sekolah, serta tidak pernah terlibat tindakan pelanggaran berat maupun tindak pidana.',
    'Demikian surat keterangan berkelakuan baik ini dibuat dengan sebenar-benarnya untuk dipergunakan sebagaimana mestinya.'
  ),
  (
    'lainnya',
    'Surat Keterangan Lainnya',
    'SURAT KETERANGAN',
    '421.2',
    'Yang bertanda tangan di bawah ini, Kepala SD Negeri 4 Danger menerangkan dengan sesungguhnya bahwa:',
    'Peserta didik atas nama {{nama_siswa}} (NIS/NISN: {{nis}} / {{nisn}}), tempat/tanggal lahir {{ttl}}, saat ini terdaftar pada {{kelas}} di SD Negeri 4 Danger.

Surat keterangan ini diterbitkan pada tanggal {{tanggal_surat}} dengan nomor {{nomor_surat}} sesuai permohonan yang bersangkutan.',
    'Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.'
  )
on conflict (letter_type) do nothing;
