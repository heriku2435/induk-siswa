import React from 'react';

export function SimpleBarChart({ data = [], colorClass = 'bg-brand-600', emptyText = 'Belum ada data grafik.' }) {
  if (!data.length) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">
        {emptyText}
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-3">
      {data.map((item) => {
        const pct = Math.max(2, Math.round((item.value / maxVal) * 100));
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="truncate pr-2 text-slate-700">{item.label}</span>
              <span className="shrink-0 font-bold text-slate-900">{item.value}</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${colorClass}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function SimpleLineChart({ data = [], emptyText = 'Belum ada data nilai rapor.' }) {
  if (!data.length) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">
        {emptyText}
      </div>
    );
  }

  const width = 600;
  const height = 210;
  const padX = 44;
  const padTop = 22;
  const padBottom = 42;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const minVal = Math.max(0, Math.min(...data.map((d) => d.value)) - 8);
  const maxVal = Math.min(100, Math.max(...data.map((d) => d.value)) + 5);
  const span = Math.max(10, maxVal - minVal);

  const points = data.map((d, idx) => {
    const x = data.length === 1 ? padX + innerW / 2 : padX + (idx / (data.length - 1)) * innerW;
    const y = padTop + innerH - ((d.value - minVal) / span) * innerH;
    return { ...d, x, y };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full min-w-[360px]">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padTop + innerH * (1 - t);
          const labelVal = Math.round(minVal + span * t);
          return (
            <g key={t}>
              <line x1={padX} x2={width - padX} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="4 4" />
              <text x={padX - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#64748b">
                {labelVal}
              </text>
            </g>
          );
        })}

        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="#1d4ed8"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />
        )}

        {points.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="5.5" fill="#1d4ed8" stroke="#ffffff" strokeWidth="2.5" />
            <text x={p.x} y={p.y - 12} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
              {p.value.toFixed(1)}
            </text>
            <text x={p.x} y={height - 14} textAnchor="middle" fontSize="10.5" fill="#475569">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
