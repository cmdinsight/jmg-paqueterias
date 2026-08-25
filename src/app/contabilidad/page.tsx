import { prisma } from "@/lib/db";
import {
  agregarViajes,
  gananciaViaje,
  resumenContabilidad,
  calcularAlertas,
  sumaGastosFijosEnMes,
  gastoFijoAplicaEnMes,
  type ViajeInput,
  type GastoFijoInput,
} from "@/lib/calc";
import {
  fmtMoney,
  fmtPct,
  fmtFecha,
  mesActual,
  mesRange,
  toISODateOnly,
  toMesKey,
  ultimosMeses,
} from "@/lib/format";
import { TIPOS_GASTO_VIAJE, COLOR_GASTO_VIAJE, COLOR_GASTO_FIJO } from "@/lib/constants";
import Card from "@/components/Card";
import KpiCard from "@/components/KpiCard";
import { DataBarRow, RankingRow } from "@/components/DataBar";
import FilterBar, { FilterField, inputClass, inputStyle } from "@/components/FilterBar";
import { MonthParamInput, SelectParamInput } from "@/components/ParamInputs";
import { createGastoViaje, deleteGastoViaje } from "@/lib/actions";

export const dynamic = "force-dynamic";

const th = "text-left text-xs font-semibold px-4 py-3 whitespace-nowrap";
const td = "px-4 py-3 whitespace-nowrap";

export default async function ContabilidadPage({
  searchParams,
}: {
  searchParams: { mes?: string; camionId?: string; choferId?: string; tipo?: string };
}) {
  const mes = searchParams.mes || mesActual();
  const camionId = searchParams.camionId || "";
  const choferId = searchParams.choferId || "";
  const tipo = searchParams.tipo || "";
  const filtroActivo = Boolean(camionId || choferId || tipo);

  const { gte, lt } = mesRange(mes);

  const [camiones, choferes, gastosFijosAllDb] = await Promise.all([
    prisma.camion.findMany({ select: { id: true, placa: true }, orderBy: { placa: "asc" } }),
    prisma.chofer.findMany({ select: { id: true, nombre: true, apellido: true }, orderBy: { nombre: "asc" } }),
    prisma.gastoFijo.findMany(),
  ]);

  const fijosInput: (GastoFijoInput & { id: string; tipo: string })[] = gastosFijosAllDb.map((g) => ({
    id: g.id,
    mes: g.mes,
    tipo: g.tipo,
    monto: g.monto,
    recurrente: g.recurrente,
    hasta: g.hasta,
  }));

  // Viajes del mes con los filtros de camión/chofer aplicados: alimentan el
  // resumen financiero principal (KPIs, barras, distribución de gastos).
  const viajesFiltradosDb = await prisma.viaje.findMany({
    where: {
      fecha: { gte, lt },
      ...(camionId ? { camionId } : {}),
      ...(choferId ? { choferId } : {}),
    },
    include: { camion: true, chofer: true },
    orderBy: { fecha: "desc" },
  });

  // Todos los viajes del mes SIN los filtros de camión/chofer: las tablas de
  // rentabilidad por camión/chofer, el ranking y las alertas siempre reflejan
  // el negocio completo del mes, independientemente de lo que se esté filtrando arriba.
  const viajesMesDb =
    camionId || choferId
      ? await prisma.viaje.findMany({
          where: { fecha: { gte, lt } },
          include: { camion: true, chofer: true },
          orderBy: { fecha: "desc" },
        })
      : viajesFiltradosDb;

  // Gastos por viaje (manuales) del mes, respetando los filtros de camión y tipo
  // (el filtro de chofer no aplica porque GastoViaje no tiene choferId).
  const gastosViajeDb = await prisma.gastoViaje.findMany({
    where: {
      fecha: { gte, lt },
      ...(camionId ? { camionId } : {}),
      ...(tipo ? { tipo } : {}),
    },
    include: { camion: true, viaje: true },
    orderBy: { fecha: "desc" },
  });

  const mapViaje = (v: (typeof viajesFiltradosDb)[number]): ViajeInput => ({
    id: v.id,
    fecha: toISODateOnly(v.fecha),
    camionId: v.camionId,
    choferId: v.choferId,
    mIni: v.mIni,
    mFin: v.mFin,
    diesel: v.diesel,
    ingreso: v.ingreso,
    pagoChofer: v.pagoChofer,
  });

  const viajesFiltrados = viajesFiltradosDb.map(mapViaje);
  const viajesMes = viajesMesDb.map(mapViaje);

  const otrosGastosMonto = gastosViajeDb.reduce((s, g) => s + g.monto, 0);

  // Total de gastos por viaje del mes sin filtros (para las alertas). Si no hay
  // filtro de camión/tipo activo, gastosViajeDb ya es el total sin filtrar.
  const otrosGastosMesTotal =
    camionId || tipo
      ? (await prisma.gastoViaje.aggregate({ where: { fecha: { gte, lt } }, _sum: { monto: true } }))._sum.monto ?? 0
      : otrosGastosMonto;

  // Gastos fijos: son de empresa, no atribuibles a un camión/chofer/tipo puntual.
  // Si hay algún filtro de camión, chofer o tipo activo, se excluyen del resumen mostrado.
  const gastosFijosMonto = filtroActivo ? 0 : sumaGastosFijosEnMes(fijosInput, mes);
  // Total real de gastos fijos del mes (sin excluir por filtros), usado solo para las alertas.
  const gastosFijosMesTotal = sumaGastosFijosEnMes(fijosInput, mes);

  const resumen = resumenContabilidad(viajesFiltrados, otrosGastosMonto, gastosFijosMonto);

  // Las alertas se calculan siempre sobre el mes completo (ingresos, gastos fijos y
  // margen neto del negocio entero), sin los filtros de camión/chofer/tipo del panel:
  // así una alerta de "margen neto bajo" no desaparece solo porque el usuario filtró
  // por un camión que sí es rentable.
  const resumenAlertas = resumenContabilidad(viajesMes, otrosGastosMesTotal, gastosFijosMesTotal);

  const porCamionMap = new Map<string, { placa: string; ingresos: number; costos: number }>();
  for (const v of viajesMesDb) {
    const cur = porCamionMap.get(v.camionId) ?? { placa: v.camion.placa, ingresos: 0, costos: 0 };
    cur.ingresos += v.ingreso;
    cur.costos += v.diesel + v.pagoChofer;
    porCamionMap.set(v.camionId, cur);
  }
  const porCamion = [...porCamionMap.values()]
    .map((c) => ({
      ...c,
      ganancia: c.ingresos - c.costos,
      margen: c.ingresos ? (c.ingresos - c.costos) / c.ingresos : 0,
    }))
    .sort((a, b) => b.ganancia - a.ganancia);

  const porChoferMap = new Map<string, { nombre: string; ingresos: number; costos: number }>();
  for (const v of viajesMesDb) {
    const nombre = `${v.chofer.nombre} ${v.chofer.apellido}`;
    const cur = porChoferMap.get(v.choferId) ?? { nombre, ingresos: 0, costos: 0 };
    cur.ingresos += v.ingreso;
    cur.costos += v.diesel + v.pagoChofer;
    porChoferMap.set(v.choferId, cur);
  }
  const porChofer = [...porChoferMap.values()]
    .map((c) => ({
      ...c,
      ganancia: c.ingresos - c.costos,
      margen: c.ingresos ? (c.ingresos - c.costos) / c.ingresos : 0,
    }))
    .sort((a, b) => b.ganancia - a.ganancia);

  const alertas = calcularAlertas({
    viajes: viajesMes,
    porCamion: porCamion.map((c) => ({ placa: c.placa, costos: c.costos, ingreso: c.ingresos })),
    pctGastosFijos: resumenAlertas.pctGastosFijos,
    margenNeto: resumenAlertas.margenNeto,
    ingresos: resumenAlertas.ingresos,
  });

  // Top 5 viajes con mayor ganancia del mes completo.
  const rankingViajes = [...viajesMesDb]
    .map((v) => ({ id: v.id, carga: v.carga, placa: v.camion.placa, ganancia: gananciaViaje(v) }))
    .sort((a, b) => b.ganancia - a.ganancia)
    .slice(0, 5);
  const maxGananciaRanking = Math.max(...rankingViajes.map((r) => Math.max(0, r.ganancia)), 1);

  // --- Distribución de gastos (respeta los filtros activos) ---
  type DistItem = { label: string; monto: number; color: string };
  const dist: DistItem[] = [];
  const aggFiltrado = agregarViajes(viajesFiltrados);
  if (aggFiltrado.pagoChofer > 0) dist.push({ label: "Pago a choferes", monto: aggFiltrado.pagoChofer, color: "#1d3a5c" });
  if (aggFiltrado.diesel > 0) dist.push({ label: "Diésel", monto: aggFiltrado.diesel, color: "#2f6fb0" });

  const gastoViajePorTipo = new Map<string, number>();
  for (const g of gastosViajeDb) {
    gastoViajePorTipo.set(g.tipo, (gastoViajePorTipo.get(g.tipo) ?? 0) + g.monto);
  }
  for (const [t, monto] of gastoViajePorTipo) {
    dist.push({ label: t, monto, color: COLOR_GASTO_VIAJE[t] ?? "#8496a8" });
  }

  if (!filtroActivo) {
    const aplicables = fijosInput.filter((g) => gastoFijoAplicaEnMes(g, mes));
    const gastoFijoPorTipo = new Map<string, number>();
    for (const g of aplicables) {
      gastoFijoPorTipo.set(g.tipo, (gastoFijoPorTipo.get(g.tipo) ?? 0) + g.monto);
    }
    for (const [t, monto] of gastoFijoPorTipo) {
      dist.push({ label: t, monto, color: COLOR_GASTO_FIJO[t] ?? "#8496a8" });
    }
  }
  const distTotal = dist.reduce((s, d) => s + d.monto, 0);

  // --- Evolución mensual: últimos 8 meses con datos, terminando en el mes filtrado ---
  const candidatos = ultimosMeses(24, mes); // más reciente primero
  const mesInicioEvol = candidatos[candidatos.length - 1];
  const evolRangeGte = mesRange(mesInicioEvol).gte;

  const [viajesEvolDb, gastosEvolDb] = await Promise.all([
    prisma.viaje.findMany({
      where: { fecha: { gte: evolRangeGte, lt } },
      select: { fecha: true, ingreso: true, diesel: true, pagoChofer: true },
    }),
    prisma.gastoViaje.findMany({
      where: { fecha: { gte: evolRangeGte, lt } },
      select: { fecha: true, monto: true },
    }),
  ]);

  type MesAgg = { ingreso: number; costos: number; otros: number; cargas: number };
  const evolMap = new Map<string, MesAgg>();
  for (const v of viajesEvolDb) {
    const key = toMesKey(v.fecha);
    const cur = evolMap.get(key) ?? { ingreso: 0, costos: 0, otros: 0, cargas: 0 };
    cur.ingreso += v.ingreso;
    cur.costos += v.diesel + v.pagoChofer;
    cur.cargas += 1;
    evolMap.set(key, cur);
  }
  for (const g of gastosEvolDb) {
    const key = toMesKey(g.fecha);
    const cur = evolMap.get(key) ?? { ingreso: 0, costos: 0, otros: 0, cargas: 0 };
    cur.otros += g.monto;
    evolMap.set(key, cur);
  }

  const evolucionCompleta = candidatos.map((m) => {
    const agg = evolMap.get(m) ?? { ingreso: 0, costos: 0, otros: 0, cargas: 0 };
    const fijosMes = sumaGastosFijosEnMes(fijosInput, m);
    const gananciaNeta = agg.ingreso - agg.costos - agg.otros - fijosMes;
    return { mes: m, ingreso: agg.ingreso, gananciaNeta, cargas: agg.cargas };
  });

  const evolucionConDatos = evolucionCompleta
    .filter((e) => e.cargas > 0)
    .slice(0, 8)
    .reverse();
  const maxEvol = Math.max(
    ...evolucionConDatos.map((e) => Math.max(e.ingreso, Math.abs(e.gananciaNeta))),
    1
  );

  const max3 = Math.max(resumen.ingresos, resumen.costosOperativos, resumen.gastosFijos, Math.abs(resumen.gananciaNeta), 1);

  const alertaColors: Record<"roja" | "amarilla", { text: string; bg: string }> = {
    roja: { text: "#a83232", bg: "#fbeaea" },
    amarilla: { text: "#8a6a1f", bg: "#fdf4e0" },
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-5">Contabilidad</h1>

      <FilterBar>
        <FilterField label="Mes">
          <MonthParamInput paramKey="mes" defaultValue={mes} />
        </FilterField>
        <FilterField label="Camión">
          <SelectParamInput
            paramKey="camionId"
            defaultValue={camionId}
            options={camiones.map((c) => ({ value: c.id, label: c.placa }))}
          />
        </FilterField>
        <FilterField label="Chofer">
          <SelectParamInput
            paramKey="choferId"
            defaultValue={choferId}
            options={choferes.map((c) => ({ value: c.id, label: `${c.nombre} ${c.apellido}` }))}
          />
        </FilterField>
        <FilterField label="Tipo de gasto">
          <SelectParamInput
            paramKey="tipo"
            defaultValue={tipo}
            options={TIPOS_GASTO_VIAJE.map((t) => ({ value: t, label: t }))}
          />
        </FilterField>
      </FilterBar>

      {filtroActivo && (
        <div className="text-xs mb-4" style={{ color: "#8496a8" }}>
          Los gastos fijos se excluyen de este resumen mientras haya un filtro de camión, chofer o tipo de
          gasto activo (no son atribuibles a un camión/chofer/tipo específico).
        </div>
      )}

      {/* KPIs principales */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KpiCard label="Ingresos totales" value={fmtMoney(resumen.ingresos)} />
        <KpiCard label="Costos operativos" value={fmtMoney(resumen.costosOperativos)} />
        <KpiCard label="Gastos por viaje" value={fmtMoney(resumen.otrosGastos)} />
        <KpiCard label="Gastos fijos" value={fmtMoney(resumen.gastosFijos)} />
        <KpiCard label="Ganancia bruta" value={fmtMoney(resumen.gananciaBruta)} />
        <KpiCard
          label="Ganancia neta"
          value={fmtMoney(resumen.gananciaNeta)}
          color={resumen.gananciaNeta >= 0 ? "#2f6d43" : "#a83232"}
        />
        <KpiCard
          label="Margen neto"
          value={fmtPct(resumen.margenNeto)}
          color={resumen.margenNeto >= 0 ? "#2f6d43" : "#a83232"}
        />
        <KpiCard label="Costo total" value={fmtMoney(resumen.costoTotal)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <Card title="Ingresos, costos y ganancia">
          <DataBarRow label="Ingresos" value={resumen.ingresos} valueLabel={fmtMoney(resumen.ingresos)} max={max3} color="#1d3a5c" />
          <DataBarRow
            label="Costos operativos"
            value={resumen.costosOperativos}
            valueLabel={fmtMoney(resumen.costosOperativos)}
            max={max3}
            color="#2f6fb0"
          />
          <DataBarRow
            label="Gastos fijos"
            value={resumen.gastosFijos}
            valueLabel={fmtMoney(resumen.gastosFijos)}
            max={max3}
            color="#6b8099"
          />
          <DataBarRow
            label="Ganancia neta"
            value={resumen.gananciaNeta}
            valueLabel={fmtMoney(resumen.gananciaNeta)}
            max={max3}
            color={resumen.gananciaNeta >= 0 ? "#2f6d43" : "#a83232"}
          />
        </Card>

        <Card title="Distribución de gastos">
          {dist.length === 0 ? (
            <div className="text-xs py-2" style={{ color: "#8496a8" }}>
              Sin gastos registrados este mes.
            </div>
          ) : (
            dist
              .sort((a, b) => b.monto - a.monto)
              .map((d) => (
                <DataBarRow
                  key={d.label}
                  label={d.label}
                  value={d.monto}
                  valueLabel={`${fmtMoney(d.monto)} · ${fmtPct(distTotal ? d.monto / distTotal : 0)}`}
                  max={distTotal || 1}
                  color={d.color}
                />
              ))
          )}
        </Card>
      </div>

      {/* Evolución mensual */}
      <Card title="Evolución mensual" className="mb-6">
        {evolucionConDatos.length === 0 ? (
          <div className="text-xs py-2" style={{ color: "#8496a8" }}>
            Aún no hay suficientes datos históricos.
          </div>
        ) : (
          <div className="flex items-end gap-4 overflow-x-auto pb-1" style={{ minHeight: 180 }}>
            {evolucionConDatos.map((e) => (
              <div key={e.mes} className="flex flex-col items-center gap-1 shrink-0" style={{ width: 56 }}>
                <div className="flex items-end gap-1" style={{ height: 130 }}>
                  <div className="flex flex-col items-center justify-end" style={{ height: "100%" }}>
                    <div className="font-num text-[9px]" style={{ color: "#42596f" }}>
                      {fmtMoney(e.ingreso)}
                    </div>
                    <div
                      style={{
                        width: 14,
                        height: Math.max(4, (e.ingreso / maxEvol) * 110),
                        background: "#1d3a5c",
                        borderRadius: "3px 3px 0 0",
                      }}
                    />
                  </div>
                  <div className="flex flex-col items-center justify-end" style={{ height: "100%" }}>
                    <div className="font-num text-[9px]" style={{ color: "#42596f" }}>
                      {fmtMoney(e.gananciaNeta)}
                    </div>
                    <div
                      style={{
                        width: 14,
                        height: Math.max(4, (Math.abs(e.gananciaNeta) / maxEvol) * 110),
                        background: e.gananciaNeta >= 0 ? "#2f6d43" : "#a83232",
                        borderRadius: "3px 3px 0 0",
                      }}
                    />
                  </div>
                </div>
                <div className="font-num text-[10px]" style={{ color: "#8496a8" }}>
                  {e.mes}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center gap-4 mt-3 text-xs" style={{ color: "#6b8099" }}>
          <span className="inline-flex items-center gap-1">
            <span style={{ width: 8, height: 8, borderRadius: 2, background: "#1d3a5c", display: "inline-block" }} />
            Ingresos
          </span>
          <span className="inline-flex items-center gap-1">
            <span style={{ width: 8, height: 8, borderRadius: 2, background: "#2f6d43", display: "inline-block" }} />
            Ganancia neta
          </span>
        </div>
      </Card>

      {/* KPIs secundarios */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KpiCard label="Ingreso prom./viaje" value={fmtMoney(resumen.ingresoPromedioPorViaje)} />
        <KpiCard label="Costo prom./viaje" value={fmtMoney(resumen.costoPromedioPorViaje)} />
        <KpiCard label="Ganancia prom./viaje" value={fmtMoney(resumen.gananciaPromedioPorViaje)} />
        <KpiCard label="% gastos fijos / ingresos" value={fmtPct(resumen.pctGastosFijos)} />
        <KpiCard label="Ingreso/milla" value={fmtMoney(resumen.ingresoPorMilla)} />
        <KpiCard label="Costo/milla" value={fmtMoney(resumen.costoPorMilla)} />
        <KpiCard label="Ganancia/milla" value={fmtMoney(resumen.gananciaPorMilla)} />
        <KpiCard
          label="Punto de equilibrio"
          value={resumen.puntoDeEquilibrio != null ? `${resumen.puntoDeEquilibrio} viajes` : "—"}
        />
      </div>

      {/* Rentabilidad por camión / chofer */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <div className="rounded-card border bg-white overflow-hidden" style={{ borderColor: "#dde5ed" }}>
          <h3 className="text-sm font-semibold px-4 pt-4 pb-2">Rentabilidad por camión</h3>
          <div className="table-scroll">
            <table className="text-sm">
              <thead>
                <tr style={{ background: "#f7f9fb" }}>
                  <th className={th} style={{ color: "#42596f" }}>Placa</th>
                  <th className={th} style={{ color: "#42596f" }}>Ingresos</th>
                  <th className={th} style={{ color: "#42596f" }}>Costos</th>
                  <th className={th} style={{ color: "#42596f" }}>Ganancia</th>
                  <th className={th} style={{ color: "#42596f" }}>Margen</th>
                </tr>
              </thead>
              <tbody>
                {porCamion.map((c) => (
                  <tr key={c.placa} className="border-t" style={{ borderColor: "#dde5ed" }}>
                    <td className={`${td} font-num font-medium`}>{c.placa}</td>
                    <td className={`${td} font-num`}>{fmtMoney(c.ingresos)}</td>
                    <td className={`${td} font-num`}>{fmtMoney(c.costos)}</td>
                    <td className={`${td} font-num font-medium`} style={{ color: c.ganancia >= 0 ? "#2f6d43" : "#a83232" }}>
                      {fmtMoney(c.ganancia)}
                    </td>
                    <td className={`${td} font-num`}>{fmtPct(c.margen)}</td>
                  </tr>
                ))}
                {porCamion.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-sm" style={{ color: "#8496a8" }}>
                      Sin viajes registrados este mes.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-card border bg-white overflow-hidden" style={{ borderColor: "#dde5ed" }}>
          <h3 className="text-sm font-semibold px-4 pt-4 pb-2">Rentabilidad por chofer</h3>
          <div className="table-scroll">
            <table className="text-sm">
              <thead>
                <tr style={{ background: "#f7f9fb" }}>
                  <th className={th} style={{ color: "#42596f" }}>Chofer</th>
                  <th className={th} style={{ color: "#42596f" }}>Ingresos</th>
                  <th className={th} style={{ color: "#42596f" }}>Costos</th>
                  <th className={th} style={{ color: "#42596f" }}>Ganancia</th>
                  <th className={th} style={{ color: "#42596f" }}>Margen</th>
                </tr>
              </thead>
              <tbody>
                {porChofer.map((c) => (
                  <tr key={c.nombre} className="border-t" style={{ borderColor: "#dde5ed" }}>
                    <td className={td}>{c.nombre}</td>
                    <td className={`${td} font-num`}>{fmtMoney(c.ingresos)}</td>
                    <td className={`${td} font-num`}>{fmtMoney(c.costos)}</td>
                    <td className={`${td} font-num font-medium`} style={{ color: c.ganancia >= 0 ? "#2f6d43" : "#a83232" }}>
                      {fmtMoney(c.ganancia)}
                    </td>
                    <td className={`${td} font-num`}>{fmtPct(c.margen)}</td>
                  </tr>
                ))}
                {porChofer.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-sm" style={{ color: "#8496a8" }}>
                      Sin viajes registrados este mes.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Ranking */}
        <Card title="Viajes con mayor ganancia">
          {rankingViajes.length === 0 ? (
            <div className="text-xs py-2" style={{ color: "#8496a8" }}>
              Sin viajes registrados este mes.
            </div>
          ) : (
            rankingViajes.map((r, idx) => (
              <RankingRow
                key={r.id}
                rank={idx + 1}
                label={`${r.carga} · ${r.placa}`}
                valueLabel={fmtMoney(r.ganancia)}
                pct={(Math.max(0, r.ganancia) / maxGananciaRanking) * 100}
                color={r.ganancia >= 0 ? "#2f6d43" : "#a83232"}
              />
            ))
          )}
        </Card>

        {/* Alertas */}
        <Card title="Alertas">
          {alertas.length === 0 ? (
            <div
              className="rounded-std px-3 py-2 text-sm"
              style={{ color: "#2f6d43", background: "#e6f0e8" }}
            >
              Sin alertas este mes.
            </div>
          ) : (
            <div className="grid gap-2">
              {alertas.map((a, idx) => {
                const c = alertaColors[a.severidad];
                return (
                  <div
                    key={idx}
                    className="rounded-std px-3 py-2 text-sm flex flex-col gap-0.5"
                    style={{ color: c.text, background: c.bg }}
                  >
                    <span className="text-xs font-semibold">{a.tipo}</span>
                    <span>{a.mensaje}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Registrar gasto */}
      <Card title="Registrar gasto" className="mb-6">
        <form action={createGastoViaje} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Fecha
            <input type="date" name="fecha" required defaultValue={`${mes}-01`} className={`${inputClass} font-num`} style={inputStyle} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Tipo
            <select name="tipo" required className={inputClass} style={inputStyle}>
              <option value="">Selecciona un tipo</option>
              {TIPOS_GASTO_VIAJE.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Monto
            <input type="number" step="any" name="monto" required className={`${inputClass} font-num`} style={inputStyle} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Camión (opcional)
            <select name="camionId" className={inputClass} style={inputStyle}>
              <option value="">Sin asignar</option>
              {camiones.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.placa}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Viaje (opcional)
            <select name="viajeId" className={inputClass} style={inputStyle}>
              <option value="">Sin asignar</option>
              {viajesMesDb.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.carga} · {fmtFecha(toISODateOnly(v.fecha))}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium md:col-span-2" style={{ color: "#42596f" }}>
            Descripción
            <input type="text" name="desc" className={inputClass} style={inputStyle} />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="rounded-std px-5 min-h-[40px] text-sm font-medium text-white"
              style={{ background: "#1d3a5c" }}
            >
              Guardar gasto
            </button>
          </div>
        </form>
      </Card>

      {/* Tabla de gastos registrados */}
      <div className="rounded-card border bg-white overflow-hidden" style={{ borderColor: "#dde5ed" }}>
        <h3 className="text-sm font-semibold px-4 pt-4 pb-2">Gastos registrados del mes</h3>
        <div className="table-scroll">
          <table className="text-sm">
            <thead>
              <tr style={{ background: "#f7f9fb" }}>
                <th className={th} style={{ color: "#42596f" }}>Fecha</th>
                <th className={th} style={{ color: "#42596f" }}>Tipo</th>
                <th className={th} style={{ color: "#42596f" }}>Descripción</th>
                <th className={th} style={{ color: "#42596f" }}>Camión</th>
                <th className={th} style={{ color: "#42596f" }}>Viaje</th>
                <th className={th} style={{ color: "#42596f" }}>Monto</th>
                <th className={th} style={{ color: "#42596f" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {gastosViajeDb.map((g) => (
                <tr key={g.id} className="border-t" style={{ borderColor: "#dde5ed" }}>
                  <td className={`${td} font-num`}>{fmtFecha(toISODateOnly(g.fecha))}</td>
                  <td className={td}>{g.tipo}</td>
                  <td className={td} style={{ color: "#42596f" }}>{g.desc || "—"}</td>
                  <td className={`${td} font-num`}>{g.camion?.placa ?? "—"}</td>
                  <td className={td}>{g.viaje?.carga ?? "—"}</td>
                  <td className={`${td} font-num`}>{fmtMoney(g.monto)}</td>
                  <td className={td}>
                    <form action={deleteGastoViaje.bind(null, g.id)} className="no-print">
                      <button type="submit" className="text-xs font-medium" style={{ color: "#a83232" }}>
                        Eliminar
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              {gastosViajeDb.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-sm" style={{ color: "#8496a8" }}>
                    Sin gastos registrados este mes con los filtros seleccionados.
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
