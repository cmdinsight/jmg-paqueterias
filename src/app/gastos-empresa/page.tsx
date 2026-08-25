import { prisma } from "@/lib/db";
import {
  sumaGastosFijosEnMes,
  gastoFijoAplicaEnMes,
  type GastoFijoInput,
} from "@/lib/calc";
import { fmtMoney, fmtPct, mesActual, mesRange, ultimosMeses } from "@/lib/format";
import { TIPOS_GASTO_FIJO } from "@/lib/constants";
import Card from "@/components/Card";
import KpiCard from "@/components/KpiCard";
import FilterBar, { FilterField, inputClass, inputStyle } from "@/components/FilterBar";
import { MonthParamInput, SelectParamInput } from "@/components/ParamInputs";
import { RecurrenciaPill } from "@/components/Pill";
import { createGastoFijo, duplicarGastoFijo, cancelarRecurrencia, deleteGastoFijo } from "@/lib/actions";

export const dynamic = "force-dynamic";

const th = "text-left text-xs font-semibold px-4 py-3 whitespace-nowrap";
const td = "px-4 py-3 whitespace-nowrap";

export default async function GastosEmpresaPage({
  searchParams,
}: {
  searchParams: { mes?: string; tipo?: string };
}) {
  const mes = searchParams.mes || mesActual();
  const tipo = searchParams.tipo || "";

  const gastosFijosAllDb = await prisma.gastoFijo.findMany({ orderBy: { mes: "desc" } });

  const fijosInput: (GastoFijoInput & { id: string; tipo: string; desc: string | null })[] = gastosFijosAllDb.map(
    (g) => ({
      id: g.id,
      mes: g.mes,
      tipo: g.tipo,
      desc: g.desc,
      monto: g.monto,
      recurrente: g.recurrente,
      hasta: g.hasta,
    })
  );

  const fijosPorTipo = tipo ? fijosInput.filter((g) => g.tipo === tipo) : fijosInput;

  const totalMes = sumaGastosFijosEnMes(fijosPorTipo, mes);
  const aplicablesMes = fijosPorTipo.filter((g) => gastoFijoAplicaEnMes(g, mes));
  const recurrentesMes = aplicablesMes.filter((g) => g.recurrente).reduce((s, g) => s + g.monto, 0);
  const puntualesMes = aplicablesMes.filter((g) => !g.recurrente).reduce((s, g) => s + g.monto, 0);

  const { gte, lt } = mesRange(mes);
  const viajesMes = await prisma.viaje.findMany({ where: { fecha: { gte, lt } }, select: { ingreso: true } });
  const ingresosMes = viajesMes.reduce((s, v) => s + v.ingreso, 0);
  const pctSobreIngresos = ingresosMes > 0 ? totalMes / ingresosMes : null;

  // --- Evolución de gastos fijos: últimos 8 meses con datos, terminando en el mes filtrado ---
  const candidatos = ultimosMeses(24, mes); // más reciente primero
  const evolucionCompleta = candidatos.map((m) => ({
    mes: m,
    total: sumaGastosFijosEnMes(fijosPorTipo, m),
  }));
  const evolucionConDatos = evolucionCompleta
    .filter((e) => e.total > 0)
    .slice(0, 8)
    .reverse();
  const maxEvol = Math.max(...evolucionConDatos.map((e) => e.total), 1);

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-5">Gastos de empresa</h1>

      <FilterBar>
        <FilterField label="Mes">
          <MonthParamInput paramKey="mes" defaultValue={mes} />
        </FilterField>
        <FilterField label="Tipo de gasto fijo">
          <SelectParamInput
            paramKey="tipo"
            defaultValue={tipo}
            options={TIPOS_GASTO_FIJO.map((t) => ({ value: t, label: t }))}
          />
        </FilterField>
      </FilterBar>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KpiCard label="Total del mes" value={fmtMoney(totalMes)} />
        <KpiCard label="Recurrentes" value={fmtMoney(recurrentesMes)} />
        <KpiCard label="Puntuales" value={fmtMoney(puntualesMes)} />
        <KpiCard label="% sobre ingresos" value={pctSobreIngresos != null ? fmtPct(pctSobreIngresos) : "—"} />
      </div>

      {/* Evolución */}
      <Card title="Evolución de gastos fijos" className="mb-6">
        {evolucionConDatos.length === 0 ? (
          <div className="text-xs py-2" style={{ color: "#8496a8" }}>
            Aún no hay suficientes datos históricos.
          </div>
        ) : (
          <div className="flex items-end gap-3 overflow-x-auto pb-1" style={{ minHeight: 160 }}>
            {evolucionConDatos.map((e) => (
              <div key={e.mes} className="flex flex-col items-center gap-1 shrink-0" style={{ width: 42 }}>
                <div className="font-num text-[9px]" style={{ color: "#42596f" }}>
                  {fmtMoney(e.total)}
                </div>
                <div
                  style={{
                    width: 28,
                    height: Math.max(4, (e.total / maxEvol) * 120),
                    background: "#2f6fb0",
                    borderRadius: "4px 4px 0 0",
                  }}
                />
                <div className="font-num text-[10px]" style={{ color: "#8496a8" }}>
                  {e.mes}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Formulario */}
      <Card title="Registrar gasto fijo" className="mb-6">
        <form action={createGastoFijo} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Mes
            <input type="month" name="mes" required defaultValue={mes} className={`${inputClass} font-num`} style={inputStyle} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Tipo
            <select name="tipo" required className={inputClass} style={inputStyle}>
              <option value="">Selecciona un tipo</option>
              {TIPOS_GASTO_FIJO.map((t) => (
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
          <label className="flex flex-col gap-1 text-xs font-medium md:col-span-2" style={{ color: "#42596f" }}>
            Descripción
            <input type="text" name="desc" className={inputClass} style={inputStyle} />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium" style={{ color: "#42596f" }}>
            <input type="checkbox" name="recurrente" className="h-4 w-4" />
            Recurrente
          </label>
          <div className="flex items-end md:col-span-3">
            <button
              type="submit"
              className="rounded-std px-5 min-h-[40px] text-sm font-medium text-white"
              style={{ background: "#1d3a5c" }}
            >
              Guardar gasto fijo
            </button>
          </div>
        </form>
      </Card>

      {/* Tabla de gastos fijos aplicables al mes */}
      <div className="rounded-card border bg-white overflow-hidden" style={{ borderColor: "#dde5ed" }}>
        <h3 className="text-sm font-semibold px-4 pt-4 pb-2">Gastos fijos del mes</h3>
        <div className="table-scroll">
          <table className="text-sm">
            <thead>
              <tr style={{ background: "#f7f9fb" }}>
                <th className={th} style={{ color: "#42596f" }}>Tipo</th>
                <th className={th} style={{ color: "#42596f" }}>Descripción</th>
                <th className={th} style={{ color: "#42596f" }}>Desde</th>
                <th className={th} style={{ color: "#42596f" }}>Recurrencia</th>
                <th className={th} style={{ color: "#42596f" }}>Monto</th>
                <th className={th} style={{ color: "#42596f" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {aplicablesMes.map((g) => (
                <tr key={g.id} className="border-t" style={{ borderColor: "#dde5ed" }}>
                  <td className={td}>{g.tipo}</td>
                  <td className={td} style={{ color: "#42596f" }}>{g.desc || "—"}</td>
                  <td className={`${td} font-num`}>{g.mes}</td>
                  <td className={td}>
                    <RecurrenciaPill recurrente={g.recurrente} hasta={g.hasta} />
                  </td>
                  <td className={`${td} font-num`}>{fmtMoney(g.monto)}</td>
                  <td className={td}>
                    <div className="no-print flex items-center gap-3">
                      <form action={duplicarGastoFijo.bind(null, g.id, mes)}>
                        <button type="submit" className="text-xs font-medium" style={{ color: "#2f6fb0" }}>
                          Duplicar
                        </button>
                      </form>
                      {g.recurrente && !g.hasta && (
                        <form action={cancelarRecurrencia.bind(null, g.id, mes)}>
                          <button type="submit" className="text-xs font-medium" style={{ color: "#8a6a1f" }}>
                            Cancelar recurrencia
                          </button>
                        </form>
                      )}
                      <form action={deleteGastoFijo.bind(null, g.id)}>
                        <button type="submit" className="text-xs font-medium" style={{ color: "#a83232" }}>
                          Eliminar
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
              {aplicablesMes.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-sm" style={{ color: "#8496a8" }}>
                    Sin gastos fijos aplicables a este mes con los filtros seleccionados.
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
