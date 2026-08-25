import { prisma } from "@/lib/db";
import { agregarViajes, gananciaViaje, margenViaje, millasRecorridas, type ViajeInput } from "@/lib/calc";
import { fmtMoney, fmtMiles, fmtPct, fmtFecha, mesActual, mesRange, toISODateOnly } from "@/lib/format";
import KpiCard from "@/components/KpiCard";
import Card from "@/components/Card";
import { DataBarRow, RankingRow } from "@/components/DataBar";
import { MonthParamInput } from "@/components/ParamInputs";

export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Tipos auxiliares para las secciones de ranking.
// ---------------------------------------------------------------------------

type ViajeRow = ViajeInput & {
  carga: string;
  camionPlaca: string;
  choferNombre: string;
};

type RankingItem = { label: string; value: number; valueLabel: string };

function SinDatos() {
  return (
    <div className="text-xs py-2" style={{ color: "#8496a8" }}>
      Sin datos este mes
    </div>
  );
}

function RankingList({ items }: { items: RankingItem[] }) {
  if (items.length === 0) return <SinDatos />;
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 0);
  return (
    <>
      {items.map((item, idx) => (
        <RankingRow
          key={`${item.label}-${idx}`}
          rank={idx + 1}
          label={item.label}
          valueLabel={item.valueLabel}
          pct={max > 0 ? (Math.abs(item.value) / max) * 100 : 0}
        />
      ))}
    </>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: { mes?: string };
}) {
  const mes = searchParams.mes || mesActual();
  const { gte, lt } = mesRange(mes);

  const viajesDb = await prisma.viaje.findMany({
    where: { fecha: { gte, lt } },
    include: { camion: true, chofer: true },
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
    camionPlaca: v.camion.placa,
    choferNombre: `${v.chofer.nombre} ${v.chofer.apellido}`,
  }));

  const agg = agregarViajes(viajes);

  // Margen promedio por viaje: media de los márgenes individuales, no el margen agregado.
  const margenPromedio =
    viajes.length > 0 ? viajes.reduce((s, v) => s + margenViaje(v), 0) / viajes.length : 0;

  // Camiones / choferes distintos con al menos un viaje en el mes.
  const camionesConViaje = new Set(viajes.map((v) => v.camionId));
  const choferesConViaje = new Set(viajes.map((v) => v.choferId));
  const gananciaPorCamionKpi = camionesConViaje.size > 0 ? agg.ganancia / camionesConViaje.size : 0;
  const gananciaPorChoferKpi = choferesConViaje.size > 0 ? agg.ganancia / choferesConViaje.size : 0;

  // ---------------------------------------------------------------------
  // Agrupaciones por camión / chofer.
  // ---------------------------------------------------------------------

  type Grupo = {
    label: string;
    ingreso: number;
    diesel: number;
    pagoChofer: number;
    millas: number;
    cargas: number;
  };

  const porCamion = new Map<string, Grupo>();
  const porChofer = new Map<string, Grupo>();

  for (const v of viajes) {
    const millas = millasRecorridas(v.mIni, v.mFin);

    const c = porCamion.get(v.camionId) ?? {
      label: v.camionPlaca,
      ingreso: 0,
      diesel: 0,
      pagoChofer: 0,
      millas: 0,
      cargas: 0,
    };
    c.ingreso += v.ingreso;
    c.diesel += v.diesel;
    c.pagoChofer += v.pagoChofer;
    c.millas += millas;
    c.cargas += 1;
    porCamion.set(v.camionId, c);

    const ch = porChofer.get(v.choferId) ?? {
      label: v.choferNombre,
      ingreso: 0,
      diesel: 0,
      pagoChofer: 0,
      millas: 0,
      cargas: 0,
    };
    ch.ingreso += v.ingreso;
    ch.diesel += v.diesel;
    ch.pagoChofer += v.pagoChofer;
    ch.millas += millas;
    ch.cargas += 1;
    porChofer.set(v.choferId, ch);
  }

  const gananciaGrupo = (g: Grupo) => g.ingreso - g.diesel - g.pagoChofer;

  // 1. Choferes más rentables (por ganancia)
  const choferesRentables: RankingItem[] = [...porChofer.values()]
    .map((g) => ({ label: g.label, value: gananciaGrupo(g), valueLabel: fmtMoney(gananciaGrupo(g)) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 2. Camiones más rentables (por ganancia)
  const camionesRentables: RankingItem[] = [...porCamion.values()]
    .map((g) => ({ label: g.label, value: gananciaGrupo(g), valueLabel: fmtMoney(gananciaGrupo(g)) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 3. Viajes con mayor ganancia (individuales)
  const viajesRentables: RankingItem[] = [...viajes]
    .map((v) => ({
      label: `${v.carga} · ${fmtFecha(v.fecha)}`,
      value: gananciaViaje(v),
      valueLabel: fmtMoney(gananciaViaje(v)),
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 4. Camiones con más millas
  const camionesMillas: RankingItem[] = [...porCamion.values()]
    .map((g) => ({ label: g.label, value: g.millas, valueLabel: `${fmtMiles(g.millas)} mi` }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 5. Choferes con más cargas
  const choferesCargas: RankingItem[] = [...porChofer.values()]
    .map((g) => ({ label: g.label, value: g.cargas, valueLabel: String(g.cargas) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  // 6. Mejor eficiencia (menor costo/milla), ascendente, se excluyen camiones sin millas.
  const camionesEficiencia: RankingItem[] = [...porCamion.values()]
    .filter((g) => g.millas > 0)
    .map((g) => {
      const costoPorMilla = (g.diesel + g.pagoChofer) / g.millas;
      return { label: g.label, value: costoPorMilla, valueLabel: `${fmtMoney(costoPorMilla)}/mi` };
    })
    .sort((a, b) => a.value - b.value)
    .slice(0, 5);

  // Para RankingList, el "mejor" (menor valor) debe verse con la barra más
  // llena. Invertimos la base de comparación usando el máximo del propio
  // listado ya recortado, así el primero (menor costo) no necesariamente
  // tiene la barra más corta: usamos 1 - value/max normalizado aparte.
  const maxCostoPorMilla = Math.max(...camionesEficiencia.map((i) => i.value), 0);
  const camionesEficienciaInvertida: RankingItem[] = camionesEficiencia.map((i) => ({
    ...i,
    value: maxCostoPorMilla > 0 ? maxCostoPorMilla - i.value + maxCostoPorMilla * 0.05 : 0,
  }));

  // ---------------------------------------------------------------------
  // Barras ingresos vs costos.
  // ---------------------------------------------------------------------
  const barMax = Math.max(agg.ingreso, agg.pagoChofer, agg.diesel, Math.abs(agg.ganancia), 1);

  return (
    <div>
      <div className="no-print flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-semibold mb-1">Panel general</h1>
          <p className="text-sm" style={{ color: "#6b8099" }}>
            Resumen operativo del mes seleccionado.
          </p>
        </div>
        <MonthParamInput paramKey="mes" defaultValue={mes} />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KpiCard label="Ingresos totales" value={fmtMoney(agg.ingreso)} />
        <KpiCard label="Costos totales" value={fmtMoney(agg.costos)} />
        <KpiCard
          label="Ganancia total"
          value={fmtMoney(agg.ganancia)}
          color={agg.ganancia >= 0 ? "#2f6d43" : "#a83232"}
        />
        <KpiCard label="Margen prom. por viaje" value={fmtPct(margenPromedio)} />
        <KpiCard label="Ganancia por camión" value={fmtMoney(gananciaPorCamionKpi)} />
        <KpiCard label="Ganancia por chofer" value={fmtMoney(gananciaPorChoferKpi)} />
        <KpiCard label="Millas recorridas" value={fmtMiles(agg.millas)} />
        <KpiCard label="Cargas realizadas" value={String(agg.cargas)} />
      </div>

      {/* Ingresos vs costos */}
      <Card title="Ingresos vs. costos" className="mb-6">
        <DataBarRow label="Ingresos" value={agg.ingreso} valueLabel={fmtMoney(agg.ingreso)} max={barMax} color="#1d3a5c" />
        <DataBarRow
          label="Pago a choferes"
          value={agg.pagoChofer}
          valueLabel={fmtMoney(agg.pagoChofer)}
          max={barMax}
          color="#5b8fc4"
        />
        <DataBarRow label="Diésel" value={agg.diesel} valueLabel={fmtMoney(agg.diesel)} max={barMax} color="#87acd3" />
        <DataBarRow
          label="Ganancia"
          value={agg.ganancia}
          valueLabel={fmtMoney(agg.ganancia)}
          max={barMax}
          color={agg.ganancia >= 0 ? "#2f6d43" : "#a83232"}
        />
      </Card>

      {/* Rankings */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <Card title="Choferes más rentables">
          <RankingList items={choferesRentables} />
        </Card>
        <Card title="Camiones más rentables">
          <RankingList items={camionesRentables} />
        </Card>
        <Card title="Viajes con mayor ganancia">
          <RankingList items={viajesRentables} />
        </Card>
        <Card title="Camiones con más millas">
          <RankingList items={camionesMillas} />
        </Card>
        <Card title="Choferes con más cargas">
          <RankingList items={choferesCargas} />
        </Card>
        <Card title="Mejor eficiencia (menor costo/milla)">
          {camionesEficiencia.length === 0 ? (
            <SinDatos />
          ) : (
            camionesEficiencia.map((item, idx) => (
              <RankingRow
                key={`${item.label}-${idx}`}
                rank={idx + 1}
                label={item.label}
                valueLabel={item.valueLabel}
                pct={camionesEficienciaInvertida[idx].value && maxCostoPorMilla > 0
                  ? (camionesEficienciaInvertida[idx].value / (maxCostoPorMilla * 1.05)) * 100
                  : 0}
                color="#2f6d43"
              />
            ))
          )}
        </Card>
      </div>
    </div>
  );
}
