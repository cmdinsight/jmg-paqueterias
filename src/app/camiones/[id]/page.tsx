import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { agregarViajes, millasRecorridas, gananciaViaje, semaforoViaje, SEMAFORO_COLORS, type ViajeInput } from "@/lib/calc";
import { fmtMoney, fmtMiles, fmtFecha, mesActual, mesRange, toISODateOnly } from "@/lib/format";
import { EstadoPill } from "@/components/Pill";
import { MonthParamInput } from "@/components/ParamInputs";
import KpiCard from "@/components/KpiCard";
import Card from "@/components/Card";

export const dynamic = "force-dynamic";

const th = "text-left text-xs font-semibold px-4 py-3 whitespace-nowrap";
const td = "px-4 py-3 whitespace-nowrap";

type ViajeRow = ViajeInput & { carga: string; choferNombre: string };

export default async function CamionDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { mes?: string };
}) {
  const camion = await prisma.camion.findUnique({ where: { id: params.id } });
  if (!camion) notFound();

  const mes = searchParams.mes || mesActual();
  const { gte, lt } = mesRange(mes);

  const viajesDb = await prisma.viaje.findMany({
    where: { camionId: camion.id, fecha: { gte, lt } },
    include: { chofer: true },
    orderBy: { fecha: "asc" },
  });

  const viajes: ViajeRow[] = viajesDb.map((v) => ({
    id: v.id,
    fecha: toISODateOnly(v.fecha),
    camionId: v.camionId,
    choferId: v.choferId,
    mIni: v.mIni,
    mFin: v.mFin,
    diesel: v.diesel,
    ingreso: v.ingreso,
    pagoChofer: v.pagoChofer,
    carga: v.carga,
    choferNombre: `${v.chofer.nombre} ${v.chofer.apellido}`,
  }));

  const agg = agregarViajes(viajes);

  const barrasMillas = viajes.map((v) => {
    const [y, m, d] = v.fecha.split("-");
    return { label: `${d}/${m}`, millas: millasRecorridas(v.mIni, v.mFin) };
  });
  const maxMillas = Math.max(...barrasMillas.map((b) => b.millas), 1);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <Link href="/camiones" className="text-xs font-medium" style={{ color: "#1d3a5c" }}>
            ← Camiones
          </Link>
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <h1 className="font-num text-2xl font-semibold">{camion.placa}</h1>
            <EstadoPill estado={camion.estado} />
          </div>
          <p className="text-sm mt-1" style={{ color: "#6b8099" }}>
            {camion.modelo ?? "Sin modelo registrado"}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <MonthParamInput paramKey="mes" defaultValue={mes} />
          <Link
            href={`/hoja-mensual?camionId=${camion.id}&mes=${mes}`}
            className="rounded-std px-4 min-h-[40px] flex items-center text-sm font-medium text-white"
            style={{ background: "#1d3a5c" }}
          >
            Hoja mensual
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KpiCard label="Ingresos" value={fmtMoney(agg.ingreso)} />
        <KpiCard label="Costos" value={fmtMoney(agg.costos)} />
        <KpiCard
          label="Ganancia"
          value={fmtMoney(agg.ganancia)}
          color={agg.ganancia >= 0 ? "#2f6d43" : "#a83232"}
        />
        <KpiCard label="Prom. ganancia/viaje" value={fmtMoney(agg.gananciaPorCarga)} />
        <KpiCard label="Costo/milla" value={fmtMoney(agg.costoPorMilla)} />
        <KpiCard label="Millas" value={fmtMiles(agg.millas)} />
        <KpiCard label="Cargas" value={String(agg.cargas)} />
        <KpiCard label="Prom. millas/carga" value={fmtMiles(agg.millasPorCarga)} />
      </div>

      {/* Bar chart: millas por viaje */}
      <Card title="Millas por viaje" className="mb-6">
        {barrasMillas.length === 0 ? (
          <div className="text-xs py-2" style={{ color: "#8496a8" }}>
            Sin viajes este mes
          </div>
        ) : (
          <div className="flex items-end gap-2 overflow-x-auto pb-1" style={{ minHeight: 160 }}>
            {barrasMillas.map((b, idx) => (
              <div key={idx} className="flex flex-col items-center gap-1 shrink-0" style={{ width: 28 }}>
                <div
                  className="font-num text-[10px]"
                  style={{ color: "#42596f" }}
                >
                  {fmtMiles(b.millas)}
                </div>
                <div
                  style={{
                    width: 24,
                    height: Math.max(4, (b.millas / maxMillas) * 120),
                    background: "#1d3a5c",
                    borderRadius: "4px 4px 0 0",
                  }}
                />
                <div className="font-num text-[10px]" style={{ color: "#8496a8" }}>
                  {b.label}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Tabla de viajes */}
      <div className="rounded-card border bg-white overflow-hidden" style={{ borderColor: "#dde5ed" }}>
        <div className="table-scroll">
          <table>
            <thead>
              <tr style={{ background: "#f6f8fa" }}>
                <th className={th} style={{ color: "#42596f" }}>Fecha</th>
                <th className={th} style={{ color: "#42596f" }}>Carga</th>
                <th className={th} style={{ color: "#42596f" }}>Chofer</th>
                <th className={th} style={{ color: "#42596f" }}>Millas</th>
                <th className={th} style={{ color: "#42596f" }}>Diésel</th>
                <th className={th} style={{ color: "#42596f" }}>Cobrado</th>
                <th className={th} style={{ color: "#42596f" }}>Ganancia</th>
              </tr>
            </thead>
            <tbody>
              {viajes.map((v) => {
                const colors = SEMAFORO_COLORS[semaforoViaje(v)];
                return (
                  <tr key={v.id} className="border-t" style={{ borderColor: "#dde5ed" }}>
                    <td className={`${td} font-num`}>{fmtFecha(v.fecha)}</td>
                    <td className={td}>{v.carga}</td>
                    <td className={td}>{v.choferNombre}</td>
                    <td className={`${td} font-num`}>{fmtMiles(millasRecorridas(v.mIni, v.mFin))}</td>
                    <td className={`${td} font-num`}>{fmtMoney(v.diesel)}</td>
                    <td className={`${td} font-num`}>{fmtMoney(v.ingreso)}</td>
                    <td className={`${td} font-num font-medium`} style={{ color: colors.text }}>
                      {fmtMoney(gananciaViaje(v))}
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
