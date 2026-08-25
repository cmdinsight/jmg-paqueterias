import { prisma } from "@/lib/db";
import { agregarViajes, gananciaViaje, semaforoViaje, millasRecorridas, SEMAFORO_COLORS, type ViajeInput } from "@/lib/calc";
import { fmtMoney, fmtMiles, fmtFecha, fmtSemana, fechaHoy, semanaRange, toISODateOnly } from "@/lib/format";
import { FilterField, inputClass, inputStyle } from "@/components/FilterBar";
import { SemaforoPill } from "@/components/Pill";
import PrintButton from "@/components/PrintButton";

export const dynamic = "force-dynamic";

export default async function HojaMensualPage({
  searchParams,
}: {
  searchParams: { camionId?: string; fecha?: string };
}) {
  const fecha = searchParams.fecha || fechaHoy();
  const camionId = searchParams.camionId || "";

  const camiones = await prisma.camion.findMany({
    select: { id: true, placa: true, modelo: true },
    orderBy: { placa: "asc" },
  });

  const controles = (
    <form method="get" className="no-print flex flex-wrap items-end gap-3 mb-6">
      <FilterField label="Camión">
        <select name="camionId" defaultValue={camionId} className={inputClass} style={inputStyle}>
          <option value="">Selecciona un camión</option>
          {camiones.map((c) => (
            <option key={c.id} value={c.id}>
              {c.placa}
            </option>
          ))}
        </select>
      </FilterField>
      <FilterField label="Semana (elige cualquier día)">
        <input type="date" name="fecha" defaultValue={fecha} className={`${inputClass} font-num`} style={inputStyle} />
      </FilterField>
      <button
        type="submit"
        className="rounded-std px-5 py-2 text-sm font-medium text-white"
        style={{ background: "#1d3a5c" }}
      >
        Ver hoja
      </button>
      <PrintButton />
    </form>
  );

  if (!camionId) {
    return (
      <div>
        <h1 className="text-2xl font-semibold mb-5 no-print">Hoja semanal</h1>
        {controles}
        <p className="text-sm" style={{ color: "#6b8099" }}>
          Selecciona un camión para generar la hoja.
        </p>
      </div>
    );
  }

  const camion = await prisma.camion.findUnique({ where: { id: camionId } });

  if (!camion) {
    return (
      <div>
        <h1 className="text-2xl font-semibold mb-5 no-print">Hoja semanal</h1>
        {controles}
        <p className="text-sm" style={{ color: "#a83232" }}>
          El camión seleccionado no existe.
        </p>
      </div>
    );
  }

  const { gte, lt, inicio, fin } = semanaRange(fecha);
  const viajes = await prisma.viaje.findMany({
    where: { camionId, fecha: { gte, lt } },
    include: { chofer: true },
    orderBy: { fecha: "asc" },
  });

  const viajeInputs: ViajeInput[] = viajes.map((v) => ({
    id: v.id,
    fecha: toISODateOnly(v.fecha),
    camionId: v.camionId,
    choferId: v.choferId,
    mIni: v.mIni,
    mFin: v.mFin,
    diesel: v.diesel,
    ingreso: v.ingreso,
    pagoChofer: v.pagoChofer,
  }));
  const agg = agregarViajes(viajeInputs);

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-5 no-print">Hoja semanal</h1>
      {controles}

      <div className="rounded-card border bg-white p-6" style={{ borderColor: "#dde5ed" }}>
        {/* Encabezado */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-jmg.jpeg" width={56} height={56} className="rounded-full" alt="Paqueterías JMG" />
            <div className="text-lg font-semibold" style={{ color: "#0f2033" }}>
              Paqueterías JMG LLC
            </div>
          </div>
          <div className="text-right text-sm">
            <div>
              <span style={{ color: "#6b8099" }}>Placa: </span>
              <span className="font-num font-semibold">{camion.placa}</span>
            </div>
            <div>
              <span style={{ color: "#6b8099" }}>Modelo: </span>
              <span className="font-num">{camion.modelo || "—"}</span>
            </div>
            <div>
              <span style={{ color: "#6b8099" }}>Semana: </span>
              <span className="font-num font-semibold capitalize">{fmtSemana(inicio, fin)}</span>
            </div>
          </div>
        </div>

        {/* Tabla */}
        <div className="table-scroll">
          <table className="text-sm" style={{ tableLayout: "fixed", width: "100%" }}>
            <thead>
              <tr style={{ background: "#f7f9fb" }}>
                {[
                  "Fecha",
                  "N.º carga",
                  "Chofer",
                  "Millas ini.",
                  "Millas fin.",
                  "Recorridas",
                  "Diésel",
                  "Cobrado",
                  "Pago chofer",
                  "Ganancia",
                  "Observaciones",
                ].map((h) => (
                  <th
                    key={h}
                    className="text-left font-medium px-2 py-2"
                    style={{ color: "#6b8099", borderBottom: "1px solid #dde5ed" }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {viajes.length === 0 && (
                <tr>
                  <td colSpan={11} className="px-2 py-6 text-center text-sm" style={{ color: "#8496a8" }}>
                    Sin viajes registrados esta semana.
                  </td>
                </tr>
              )}
              {viajes.map((v) => {
                const ganancia = gananciaViaje(v);
                const colors = SEMAFORO_COLORS[semaforoViaje(v)];
                return (
                  <tr key={v.id} style={{ borderBottom: "1px solid #eef2f6" }}>
                    <td className="px-2 py-2 font-num">{fmtFecha(v.fecha)}</td>
                    <td className="px-2 py-2">{v.carga}</td>
                    <td className="px-2 py-2">
                      {v.chofer.nombre} {v.chofer.apellido}
                    </td>
                    <td className="px-2 py-2 font-num">{fmtMiles(v.mIni)}</td>
                    <td className="px-2 py-2 font-num">{fmtMiles(v.mFin)}</td>
                    <td className="px-2 py-2 font-num">{fmtMiles(millasRecorridas(v.mIni, v.mFin))}</td>
                    <td className="px-2 py-2 font-num">{fmtMoney(v.diesel)}</td>
                    <td className="px-2 py-2 font-num">{fmtMoney(v.ingreso)}</td>
                    <td className="px-2 py-2 font-num">{fmtMoney(v.pagoChofer)}</td>
                    <td className="px-2 py-2">
                      <SemaforoPill text={colors.text} bg={colors.bg} label={fmtMoney(ganancia)} />
                    </td>
                    <td className="px-2 py-2" style={{ color: "#42596f" }}>
                      {v.obs || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ background: "#f7f9fb", borderTop: "2px solid #dde5ed" }}>
                <td className="px-2 py-2 font-semibold" colSpan={2}>
                  Totales ({agg.cargas} cargas)
                </td>
                <td className="px-2 py-2" />
                <td className="px-2 py-2" />
                <td className="px-2 py-2" />
                <td className="px-2 py-2 font-num font-semibold">{fmtMiles(agg.millas)}</td>
                <td className="px-2 py-2 font-num font-semibold">{fmtMoney(agg.diesel)}</td>
                <td className="px-2 py-2 font-num font-semibold">{fmtMoney(agg.ingreso)}</td>
                <td className="px-2 py-2 font-num font-semibold">{fmtMoney(agg.pagoChofer)}</td>
                <td className="px-2 py-2 font-num font-semibold" style={{ color: agg.ganancia >= 0 ? "#2f6d43" : "#a83232" }}>
                  {fmtMoney(agg.ganancia)}
                </td>
                <td className="px-2 py-2" />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Firmas */}
        <div className="flex gap-16 mt-16">
          <div className="flex-1">
            <div style={{ borderTop: "1px solid #0f2033", height: 1 }} />
            <div className="text-xs mt-2 text-center" style={{ color: "#42596f" }}>
              Firma del chofer
            </div>
          </div>
          <div className="flex-1">
            <div style={{ borderTop: "1px solid #0f2033", height: 1 }} />
            <div className="text-xs mt-2 text-center" style={{ color: "#42596f" }}>
              Firma de supervisión
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
