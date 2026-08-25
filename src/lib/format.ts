export function fmtMoney(n: number): string {
  if (!isFinite(n)) return "$0.00";
  return n.toLocaleString("es-MX", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtMiles(n: number): string {
  if (!isFinite(n)) return "0.0";
  return n.toLocaleString("es-MX", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

export function fmtPct(n: number): string {
  if (!isFinite(n)) return "0.0%";
  return `${(n * 100).toLocaleString("es-MX", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export function fmtFecha(d: string | Date): string {
  const date = typeof d === "string" ? new Date(d + (d.length === 10 ? "T00:00:00" : "")) : d;
  return date.toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function fmtMes(mes: string): string {
  // mes: "YYYY-MM"
  const [y, m] = mes.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, 1));
  return date.toLocaleDateString("es-MX", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function mesActual(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

// Rango [gte, lt) en UTC para filtrar un campo @db.Date de Prisma por mes "YYYY-MM".
export function mesRange(mes: string): { gte: Date; lt: Date } {
  const [y, m] = mes.split("-").map(Number);
  const gte = new Date(Date.UTC(y, m - 1, 1));
  const lt = new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1));
  return { gte, lt };
}

// Convierte un Date de Prisma (@db.Date, sin hora) a "YYYY-MM-DD" para <input type="date">.
export function toISODateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// Extrae "YYYY-MM" de un Date de Prisma.
export function toMesKey(d: Date): string {
  return d.toISOString().slice(0, 7);
}

// Últimos N meses (más reciente primero) como claves "YYYY-MM", terminando en el mes dado (o el actual).
export function ultimosMeses(n: number, hasta?: string): string[] {
  const [y, m] = (hasta ?? mesActual()).split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const idx = m - 1 - i;
    const year = y + Math.floor(idx / 12);
    const month = ((idx % 12) + 12) % 12;
    out.push(`${year}-${String(month + 1).padStart(2, "0")}`);
  }
  return out;
}

export function fechaHoy(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

// Semana domingo–sábado que contiene la fecha dada ("YYYY-MM-DD").
// gte/lt: rango [domingo, domingo siguiente) en UTC, listo para filtrar Prisma.
export function semanaRange(fecha: string): { gte: Date; lt: Date; inicio: Date; fin: Date } {
  const [y, m, d] = fecha.split("-").map(Number);
  const dia = new Date(Date.UTC(y, m - 1, d));
  const diaSemana = dia.getUTCDay(); // 0 = domingo
  const inicio = new Date(dia);
  inicio.setUTCDate(dia.getUTCDate() - diaSemana);
  const fin = new Date(inicio);
  fin.setUTCDate(inicio.getUTCDate() + 6);
  const lt = new Date(inicio);
  lt.setUTCDate(inicio.getUTCDate() + 7);
  return { gte: inicio, lt, inicio, fin };
}

// Formatea un rango de semana domingo–sábado para mostrar, ej. "17 al 23 de agosto de 2026"
// o "28 de jul. al 3 de agosto de 2026" si cruza de mes.
export function fmtSemana(inicio: Date, fin: Date): string {
  const mismoMes = inicio.getUTCMonth() === fin.getUTCMonth() && inicio.getUTCFullYear() === fin.getUTCFullYear();
  const finTexto = fin.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  if (mismoMes) {
    const inicioDia = inicio.toLocaleDateString("es-MX", { day: "numeric", timeZone: "UTC" });
    return `${inicioDia} al ${finTexto}`;
  }
  const inicioTexto = inicio.toLocaleDateString("es-MX", { day: "numeric", month: "long", timeZone: "UTC" });
  return `${inicioTexto} al ${finTexto}`;
}
