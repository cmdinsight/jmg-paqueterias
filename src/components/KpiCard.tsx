export default function KpiCard({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="rounded-card border p-4 bg-white" style={{ borderColor: "#dde5ed" }}>
      <div className="text-xs font-medium mb-2" style={{ color: "#6b8099" }}>
        {label}
      </div>
      <div className="font-num text-2xl font-semibold" style={{ color: color ?? "#0f2033" }}>
        {value}
      </div>
      {sub && (
        <div className="text-xs mt-1" style={{ color: "#8496a8" }}>
          {sub}
        </div>
      )}
    </div>
  );
}
