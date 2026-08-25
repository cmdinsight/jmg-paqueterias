import Link from "next/link";
import { prisma } from "@/lib/db";
import { agregarViajes, gananciaViaje, semaforoViaje, millasRecorridas, SEMAFORO_COLORS, type ViajeInput } from "@/lib/calc";
import { fmtMoney, fmtMiles, fmtFecha, mesRange, toISODateOnly } from "@/lib/format";
import Card from "@/components/Card";
import { SemaforoPill } from "@/components/Pill";
import FilterBar, { FilterField } from "@/components/FilterBar";
import { MonthParamInput, SelectParamInput } from "@/components/ParamInputs";

export const dynamic = "force-dynamic";

export default async function HistorialPage({
  searchParams,
}: {
  searchParams: { camionId?: string; choferId?: string; mes?: string };
}) {
  const camionId = searchParams.camionId || "";
  const choferId = searchParams.choferId || "";
  const mes = searchParams.mes || "";

  const [camiones, choferes] = await Promise.all([
    prisma.camion.findMany({ select: { id: true, placa: true }, orderBy: { placa: "asc" } }),
    prisma.chofer.findMany({
      select: { id: true, nombre: true, apellido: true },
      orderBy: { nombre: "asc" },
    }),
  ]);

  const viajes = await prisma.viaje.findMany({
    where: {
      ...(camionId ? { camionId } : {}),
      ...(choferId ? { choferId } : {}),
      ...(mes ? { fecha: mesRange(mes) } : {}),
    },
    include: { camion: true, chofer: true },
    orderBy: { fecha: "desc" },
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

  // Enlace para quitar solo el filtro de mes, preservando camión/chofer.
  const clearMesParams = new URLSearchParams();
  if (camionId) clearMesParams.set("camionId", camionId);
  if (choferId) clearMesParams.set("choferId", choferId);
  const clearMesHref = `/historial${clearMesParams.toString() ? `?${clearMesParams.toString()}` : ""}`;

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-5">Historial</h1>

      <FilterBar>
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
        <FilterField label="Mes">
          <div className="flex items-center gap-2">
            <MonthParamInput paramKey="mes" defaultValue={mes} />
            {mes && (
              <Link href={clearMesHref} className="text-xs font-medium whitespace-nowrap" style={{ color: "#2f6fb0" }}>
                Todos los meses
              </Link>
            )}
          </div>
        </FilterField>
      </FilterBar>

      <Card className="mb-6">
        <p className="text-sm" style={{ color: "#42596f" }}>
          <span className="font-num font-semibold" style={{ color: "#0f2033" }}>
            {agg.cargas}
          </span>{" "}
          cargas ·{" "}
          <span className="font-num font-semibold" style={{ color: "#0f2033" }}>
            {fmtMiles(agg.millas)}
          </span>{" "}
          millas ·{" "}
          <span className="font-num font-semibold" style={{ color: "#0f2033" }}>
            {fmtMoney(agg.ingreso)}
          </span>{" "}
          ingresos ·{" "}
          <span className="font-num font-semibold" style={{ color: agg.ganancia >= 0 ? "#2f6d43" : "#a83232" }}>
            {fmtMoney(agg.ganancia)}
          </span>{" "}
          ganancia
        </p>
      </Card>

      <div className="table-scroll rounded-card border bg-white" style={{ borderColor: "#dde5ed" }}>
        <table className="text-sm">
          <thead>
            <tr style={{ background: "#f7f9fb" }}>
              {[
                "Fecha",
                "Carga",
                "Placa",
                "Chofer",
                "Millas",
                "Diésel",
                "Cobrado",
                "Pago chofer",
                "Ganancia",
                "Observaciones",
              ].map((h) => (
                <th
                  key={h}
                  className="text-left font-medium px-3 py-2 whitespace-nowrap"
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
                <td colSpan={10} className="px-3 py-6 text-center text-sm" style={{ color: "#8496a8" }}>
                  No hay viajes que coincidan con los filtros seleccionados.
                </td>
              </tr>
            )}
            {viajes.map((v) => {
              const ganancia = gananciaViaje(v);
              const colors = SEMAFORO_COLORS[semaforoViaje(v)];
              return (
                <tr key={v.id} style={{ borderBottom: "1px solid #eef2f6" }}>
                  <td className="px-3 py-2 font-num whitespace-nowrap">{fmtFecha(v.fecha)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{v.carga}</td>
                  <td className="px-3 py-2 font-num whitespace-nowrap">{v.camion.placa}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {v.chofer.nombre} {v.chofer.apellido}
                  </td>
                  <td className="px-3 py-2 font-num whitespace-nowrap">{fmtMiles(millasRecorridas(v.mIni, v.mFin))}</td>
                  <td className="px-3 py-2 font-num whitespace-nowrap">{fmtMoney(v.diesel)}</td>
                  <td className="px-3 py-2 font-num whitespace-nowrap">{fmtMoney(v.ingreso)}</td>
                  <td className="px-3 py-2 font-num whitespace-nowrap">{fmtMoney(v.pagoChofer)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <SemaforoPill text={colors.text} bg={colors.bg} label={fmtMoney(ganancia)} />
                  </td>
                  <td className="px-3 py-2" style={{ color: "#42596f" }}>
                    {v.obs || "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
