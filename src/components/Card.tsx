export default function Card({
  title,
  children,
  className = "",
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-card border bg-white p-5 ${className}`} style={{ borderColor: "#dde5ed" }}>
      {title && (
        <h3 className="text-sm font-semibold mb-3" style={{ color: "#0f2033" }}>
          {title}
        </h3>
      )}
      {children}
    </div>
  );
}
