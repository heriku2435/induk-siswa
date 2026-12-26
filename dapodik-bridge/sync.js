import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  DAPODIK_BASE_URL = 'http://localhost:5774',
  DAPODIK_NPSN,
  DAPODIK_ACCESS_TOKEN,
  BATCH_SIZE = '100',
} = process.env;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di file .env');
  process.exit(1);
}

if (!DAPODIK_NPSN || !DAPODIK_ACCESS_TOKEN) {
  console.error('❌ DAPODIK_NPSN dan DAPODIK_ACCESS_TOKEN wajib diisi di file .env');
  process.exit(1);
}

const chunkSize = Math.max(10, Number.parseInt(BATCH_SIZE, 10) || 100);
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function chunkArray(items, size) {
  const chunks = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function fetchDapodik(endpoint) {
  const url = `${DAPODIK_BASE_URL.replace(/\/+$/, '')}/WebService/${endpoint}?npsn=${encodeURIComponent(DAPODIK_NPSN)}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${DAPODIK_ACCESS_TOKEN}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Dapodik ${endpoint} HTTP ${res.status}: ${body.slice(0, 300)}`);
  }

  const json = await res.json();
  if (Array.isArray(json)) return json;
  if (Array.isArray(json.rows)) return json.rows;
  return [];
}

function normalizeDate(val) {
  if (!val || typeof val !== 'string') return null;
  const trimmed = val.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function normalizeGrade(val) {
  const num = Number.parseInt(String(val ?? '').replace(/\D/g, ''), 10);
  if (num >= 1 && num <= 6) return num;
  return 1;
}

function mapRombel(raw) {
  return {
    dapodik_id: String(raw.rombongan_belajar_id || raw.id || '').trim() || null,
    name: String(raw.nama || raw.nama_rombel || 'Rombel').trim(),
    grade_level: normalizeGrade(raw.tingkat_pendidikan_id ?? raw.tingkat_pendidikan_id_str ?? raw.nama),
    semester_code: String(raw.semester_id || '').trim(),
    homeroom_teacher: String(raw.ptk_id_str || raw.wali_kelas || '').trim(),
    curriculum: String(raw.kurikulum_id_str || 'Kurikulum Merdeka').trim(),
    room_name: String(raw.id_ruang_str || '').trim(),
    is_active: true,
  };
}

function mapStudent(raw, rombelIdMap) {
  const rombelName = String(raw.nama_rombel || raw.rombel || '').trim();
  const rombelId = rombelIdMap.get(String(raw.rombongan_belajar_id || '').trim()) || rombelIdMap.get(rombelName.toLowerCase()) || null;
  const genderRaw = String(raw.jenis_kelamin || 'L').toUpperCase();

  return {
    dapodik_id: String(raw.peserta_didik_id || raw.id || '').trim() || null,
    nis: String(raw.nipd || raw.nis || '').trim(),
    nisn: String(raw.nisn || '').trim() || null,
    nik: String(raw.nik || '').trim(),
    full_name: String(raw.nama || '').trim() || 'Tanpa Nama',
    gender: genderRaw.startsWith('P') ? 'P' : 'L',
    birth_place: String(raw.tempat_lahir || '').trim(),
    birth_date: normalizeDate(raw.tanggal_lahir),
    religion: String(raw.agama_id_str || raw.agama || 'Islam').trim(),
    address: String(raw.alamat_jalan || raw.alamat || '').trim(),
    rt_rw: [raw.rt, raw.rw].filter(Boolean).join('/'),
    village: String(raw.desa_kelurahan || '').trim(),
    district: String(raw.kecamatan || '').trim(),
    postal_code: String(raw.kode_pos || '').trim(),
    phone: String(raw.nomor_telepon_seluler || raw.telepon || '').trim(),
    father_name: String(raw.nama_ayah || '').trim(),
    father_job: String(raw.pekerjaan_ayah_id_str || '').trim(),
    mother_name: String(raw.nama_ibu || '').trim(),
    mother_job: String(raw.pekerjaan_ibu_id_str || '').trim(),
    guardian_name: String(raw.nama_wali || '').trim(),
    current_rombel_id: rombelId,
    current_rombel_name: rombelName,
    status: 'aktif',
    entry_date: normalizeDate(raw.tanggal_masuk_sekolah),
    pip_eligible: raw.layak_pip === 'Ya' || raw.layak_pip === 1 || raw.layak_pip === true,
    kip_number: String(raw.no_kip || '').trim(),
  };
}

async function batchUpsert(table, rows, conflictColumn) {
  let upserted = 0;
  for (const batch of chunkArray(rows, chunkSize)) {
    const { error } = await supabase.from(table).upsert(batch, { onConflict: conflictColumn });
    if (error) {
      throw new Error(`Upsert ${table} gagal: ${error.message}`);
    }
    upserted += batch.length;
  }
  return upserted;
}

async function main() {
  console.log('🚀 Memulai sinkronisasi Dapodik → Supabase untuk SDN 4 Danger...');
  const startedAt = new Date().toISOString();

  const { data: logRow, error: logInsertErr } = await supabase
    .from('sync_logs')
    .insert({
      sync_type: 'full',
      status: 'running',
      started_at: startedAt,
      details: { npsn: DAPODIK_NPSN, base_url: DAPODIK_BASE_URL },
    })
    .select()
    .single();

  if (logInsertErr) {
    console.warn('⚠️ Gagal membuat baris awal sync_logs:', logInsertErr.message);
  }

  let rombelsFetched = 0;
  let rombelsUpserted = 0;
  let studentsFetched = 0;
  let studentsUpserted = 0;

  try {
    // 1. Tarik & upsert rombongan belajar
    console.log('📥 Mengambil getRombonganBelajar...');
    const rawRombels = await fetchDapodik('getRombonganBelajar');
    rombelsFetched = rawRombels.length;
    console.log(`   Ditemukan ${rombelsFetched} rombel.`);

    const mappedRombels = rawRombels.map(mapRombel).filter((r) => r.dapodik_id);
    if (mappedRombels.length > 0) {
      rombelsUpserted = await batchUpsert('rombels', mappedRombels, 'dapodik_id');
      console.log(`✅ Berhasil upsert ${rombelsUpserted} rombel.`);
    }

    // Bangun peta dapodik_id/nama → UUID rombel Supabase
    const { data: dbRombels } = await supabase.from('rombels').select('id, dapodik_id, name');
    const rombelIdMap = new Map();
    for (const r of dbRombels || []) {
      if (r.dapodik_id) rombelIdMap.set(r.dapodik_id, r.id);
      if (r.name) rombelIdMap.set(r.name.toLowerCase(), r.id);
    }

    // 2. Tarik & upsert peserta didik
    console.log('📥 Mengambil getPesertaDidik...');
    const rawStudents = await fetchDapodik('getPesertaDidik');
    studentsFetched = rawStudents.length;
    console.log(`   Ditemukan ${studentsFetched} peserta didik.`);

    const mappedStudents = rawStudents
      .map((s) => mapStudent(s, rombelIdMap))
      .filter((s) => s.dapodik_id);

    if (mappedStudents.length > 0) {
      studentsUpserted = await batchUpsert('students', mappedStudents, 'dapodik_id');
      console.log(`✅ Berhasil upsert ${studentsUpserted} peserta didik.`);
    }

    if (logRow?.id) {
      await supabase
        .from('sync_logs')
        .update({
          status: 'success',
          rombels_fetched: rombelsFetched,
          rombels_upserted: rombelsUpserted,
          students_fetched: studentsFetched,
          students_upserted: studentsUpserted,
          finished_at: new Date().toISOString(),
          details: { npsn: DAPODIK_NPSN, base_url: DAPODIK_BASE_URL, batch_size: chunkSize },
        })
        .eq('id', logRow.id);
    }

    console.log('🎉 Sinkronisasi selesai dengan sukses!');
  } catch (err) {
    console.error('❌ Sinkronisasi gagal:', err.message);
    if (logRow?.id) {
      await supabase
        .from('sync_logs')
        .update({
          status: studentsUpserted > 0 || rombelsUpserted > 0 ? 'partial' : 'failed',
          rombels_fetched: rombelsFetched,
          rombels_upserted: rombelsUpserted,
          students_fetched: studentsFetched,
          students_upserted: studentsUpserted,
          error_message: err.message,
          finished_at: new Date().toISOString(),
        })
        .eq('id', logRow.id);
    }
    process.exit(1);
  }
}

main();
