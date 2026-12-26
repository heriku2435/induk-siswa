import React, { useEffect, useState, useCallback } from 'react';
import { RefreshCw, Loader2, Terminal } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { SYNC_STATUS_MAP } from '../lib/constants.js';
import { formatDateTimeID } from '../lib/formatters.js';
import EmptyState from '../components/ui/EmptyState.jsx';

export default function SyncLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('sync_logs')
      .select('*')
      .order('started_at', { ascending: false })
      .limit(50);
    setLogs(data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Monitor Sinkronisasi Dapodik</h2>
          <p className="text-sm text-slate-500">
            Riwayat eksekusi skrip lokal <code>dapodik-bridge/sync.js</code> dari Web Service Dapodik.
          </p>
        </div>
        <button
          type="button"
          onClick={loadLogs}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" />
          Muat Ulang Log
        </button>
      </div>

      {/* Info Box */}
      <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
        <Terminal className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <div className="space-y-1 text-xs leading-relaxed">
          <p className="font-bold">Cara menjalankan sinkronisasi dari komputer operator (server Dapodik):</p>
          <p>
            Masuk ke folder <code className="rounded bg-white px-1.5 py-0.5">dapodik-bridge/</code>,
            atur <code className="rounded bg-white px-1.5 py-0.5">.env</code>, lalu jalankan{' '}
            <code className="rounded bg-white px-1.5 py-0.5 font-semibold">npm run sync</code>.
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
          </div>
        ) : logs.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={RefreshCw}
              title="Belum ada log sinkronisasi"
              description="Jalankan skrip dapodik-bridge/sync.js untuk menarik data siswa dan rombel dari Dapodik lokal."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3">Waktu Mulai</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Rombel (Upsert)</th>
                  <th className="px-4 py-3 text-right">Siswa (Upsert)</th>
                  <th className="px-5 py-3">Catatan / Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const meta = SYNC_STATUS_MAP[log.status] || {
                    label: log.status,
                    badge: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  return (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        <div className="font-medium">{formatDateTimeID(log.started_at)}</div>
                        <div className="text-slate-400">
                          Tipe: <span className="capitalize">{log.sync_type}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badge}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs">
                        {log.rombels_upserted} / {log.rombels_fetched}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs">
                        {log.students_upserted} / {log.students_fetched}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {log.error_message ? (
                          <span className="text-rose-600">{log.error_message}</span>
                        ) : (
                          <span className="text-emerald-700">Sinkronisasi berjalan normal</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
