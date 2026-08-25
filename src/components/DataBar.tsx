export function DataBarRow({
  label,
  value,
  valueLabel,
  max,
  color,
}: {
  label: string;
  value: number;
  valueLabel: string;
  max: number;
  color: string;
}) {
  const pct = max > 0 ? Math.min(100, (Math.max(0, value) / max) * 100) : 0;
  return (
    <div className="mb-3 last:mb-0">
      <div className="flex justify-between text-xs mb-1" style={{ color: "#42596f" }}>
        <span>{label}</span>
        <span className="font-num">{valueLabel}</span>
      </div>
      <div className="w-full rounded-std overflow-hidden" style={{ background: "#f0f3f6", height: 8 }}>
        <div className="h-full rounded-std" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export function RankingRow({
  rank,
  label,
  valueLabel,
  pct,
  color = "#1d3a5c",
}: {
  rank: number;
  label: string;
  valueLabel: string;
  pct: number;
  color?: string;
}) {
  return (
    <div className="mb-3 last:mb-0">
      <div className="flex justify-between text-xs mb-1">
        <span style={{ color: "#42596f" }}>
          <span className="font-num mr-1" style={{ color: "#8496a8" }}>
            {rank}.
          </span>
          {label}
        </span>
        <span className="font-num" style={{ color: "#0f2033" }}>
          {valueLabel}
        </span>
      </div>
      <div className="w-full rounded-std overflow-hidden" style={{ background: "#f0f3f6", height: 6 }}>
        <div className="h-full rounded-std" style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: color }} />
      </div>
    </div>
  );
}
