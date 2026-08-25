import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { millasRecorridas, gananciaViaje } from "@/lib/calc";
import { fmtMoney, fmtMiles, fmtFecha, mesActual, mesRange, toISODateOnly } from "@/lib/format";
import { EstadoPill } from "@/components/Pill";
import { MonthParamInput } from "@/components/ParamInputs";
import KpiCard from "@/components/KpiCard";

export const dynamic = "force-dynamic";

const th = "text-left text-xs font-semibold px-4 py-3 whitespace-nowrap";
const td = "px-4 py-3 whitespace-nowrap";

export default async function ChoferDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { mes?: string };
}) {
  const chofer = await prisma.chofer.findUnique({ where: { id: params.id } });
  if (!chofer) notFound();

  const mes = searchParams.mes || mesActual();
  const { gte, lt } = mesRange(mes);

  const viajesDb = await prisma.viaje.findMany({
    where: { choferId: chofer.id, fecha: { gte, lt } },
    include: { camion: true },
    orderBy: { fecha: "asc" },
  });

  const viajes = viajesDb.map((v) => ({
    id: v.id,
    fecha: toISODateOnly(v.fecha),
    carga: v.carga,
    camionPlaca: v.camion.placa,
    mIni: v.mIni,
    mFin: v.mFin,
    diesel: v.diesel,
    ingreso: v.ingreso,
    pagoChofer: v.pagoChofer,
  }));

  const totalGanado = viajes.reduce((s, v) => s + v.pagoChofer, 0);
  const totalMillas = viajes.reduce((s, v) => s + millasRecorridas(v.mIni, v.mFin), 0);
  const totalGananciaEmpresa = viajes.reduce((s, v) => s + gananciaViaje(v), 0);
  const cargas = viajes.length;
  const promGanadoPorViaje = cargas ? totalGanado / cargas : 0;
  const gananciaPorMilla = totalMillas ? totalGananciaEmpresa / totalMillas : 0;

  const subtitulo = [
    chofer.doc ? `Doc. ${chofer.doc}` : null,
    chofer.licencia ? `Lic. ${chofer.licencia}` : null,
    chofer.telefono ? chofer.telefono : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <Link href="/choferes" className="text-xs font-medium" style={{ color: "#1d3a5c" }}>
            ← Choferes
          </Link>
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <h1 className="text-2xl font-semibold">
              {chofer.nombre} {chofer.apellido}
            </h1>
            <EstadoPill estado={chofer.estado} />
          </div>
          <p className="text-sm mt-1 font-num" style={{ color: "#6b8099" }}>
            {subtitulo || "Sin datos adicionales"}
          </p>
        </div>
        <MonthParamInput paramKey="mes" defaultValue={mes} />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
        <KpiCard label="Total ganado en el mes" value={fmtMoney(totalGanado)} />
        <KpiCard label="Viajes realizados" value={String(cargas)} />
        <KpiCard label="Millas recorridas" value={fmtMiles(totalMillas)} />
        <KpiCard label="Prom. ganado/viaje" value={fmtMoney(promGanadoPorViaje)} />
        <KpiCard
          label="Ganancia para la empresa"
          value={fmtMoney(totalGananciaEmpresa)}
          color={totalGananciaEmpresa >= 0 ? "#2f6d43" : "#a83232"}
        />
        <KpiCard label="Ganancia por milla" value={fmtMoney(gananciaPorMilla)} />
      </div>

      {/* Tabla de viajes */}
      <div className="rounded-card border bg-white overflow-hidden" style={{ borderColor: "#dde5ed" }}>
        <div className="table-scroll">
          <table>
            <thead>
              <tr style={{ background: "#f6f8fa" }}>
                <th className={th} style={{ color: "#42596f" }}>Fecha</th>
                <th className={th} style={{ color: "#42596f" }}>Carga</th>
                <th className={th} style={{ color: "#42596f" }}>Placa</th>
                <th className={th} style={{ color: "#42596f" }}>Millas</th>
                <th className={th} style={{ color: "#42596f" }}>Diésel</th>
                <th className={th} style={{ color: "#42596f" }}>Ganó el chofer</th>
                <th className={th} style={{ color: "#42596f" }}>Ganancia empresa</th>
              </tr>
            </thead>
            <tbody>
              {viajes.map((v) => {
                const g = gananciaViaje(v);
                return (
                  <tr key={v.id} className="border-t" style={{ borderColor: "#dde5ed" }}>
                    <td className={`${td} font-num`}>{fmtFecha(v.fecha)}</td>
                    <td className={td}>{v.carga}</td>
                    <td className={`${td} font-num`}>{v.camionPlaca}</td>
                    <td className={`${td} font-num`}>{fmtMiles(millasRecorridas(v.mIni, v.mFin))}</td>
                    <td className={`${td} font-num`}>{fmtMoney(v.diesel)}</td>
                    <td className={`${td} font-num`}>{fmtMoney(v.pagoChofer)}</td>
                    <td
                      className={`${td} font-num font-medium`}
                      style={{ color: g >= 0 ? "#2f6d43" : "#a83232" }}
                    >
                      {fmtMoney(g)}
                    </td>
                  </tr>
                );
              })}
              {viajes.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-sm" style={{ color: "#8496a8" }}>
                    Sin viajes registrados este mes.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
