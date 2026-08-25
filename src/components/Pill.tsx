export function EstadoPill({ estado }: { estado: "activo" | "inactivo" }) {
  const active = estado === "activo";
  return (
    <span
      className="rounded-pill px-3 py-1 text-xs font-medium inline-block"
      style={{
        color: active ? "#2f6d43" : "#8a7070",
        background: active ? "#e6f0e8" : "#f0ecec",
      }}
    >
      {active ? "Activo" : "Inactivo"}
    </span>
  );
}

export function SemaforoPill({ text, bg, label }: { text: string; bg: string; label: string }) {
  return (
    <span
      className="rounded-pill px-3 py-1 text-xs font-medium inline-block"
      style={{ color: text, background: bg }}
    >
      {label}
    </span>
  );
}

export function RecurrenciaPill({ recurrente, hasta }: { recurrente: boolean; hasta: string | null }) {
  if (!recurrente) {
    return (
      <span className="rounded-pill px-3 py-1 text-xs font-medium inline-block" style={{ color: "#6b8099", background: "#f0f3f6" }}>
        Puntual
      </span>
    );
  }
  if (hasta) {
    return (
      <span className="rounded-pill px-3 py-1 text-xs font-medium inline-block" style={{ color: "#8a6a1f", background: "#fdf4e0" }}>
        Hasta {hasta}
      </span>
    );
  }
  return (
    <span className="rounded-pill px-3 py-1 text-xs font-medium inline-block" style={{ color: "#2f6d43", background: "#e6f0e8" }}>
      Recurrente
    </span>
  );
}
