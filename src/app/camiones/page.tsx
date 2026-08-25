import Link from "next/link";
import { prisma } from "@/lib/db";
import { agregarViajes, type ViajeInput } from "@/lib/calc";
import { fmtMoney, fmtMiles, mesActual, mesRange, toISODateOnly } from "@/lib/format";
import { EstadoPill } from "@/components/Pill";
import { inputClass, inputStyle } from "@/components/FilterBar";
import { createCamion, toggleCamionEstado, deleteCamion } from "@/lib/actions";

export const dynamic = "force-dynamic";

const th = "text-left text-xs font-semibold px-4 py-3 whitespace-nowrap";
const td = "px-4 py-3 whitespace-nowrap";

export default async function CamionesPage() {
  const mes = mesActual();
  const { gte, lt } = mesRange(mes);

  const [camiones, viajesMes] = await Promise.all([
    prisma.camion.findMany({ orderBy: { placa: "asc" } }),
    prisma.viaje.findMany({ where: { fecha: { gte, lt } } }),
  ]);

  const porCamion = new Map<string, ViajeInput[]>();
  for (const v of viajesMes) {
    const arr = porCamion.get(v.camionId) ?? [];
    arr.push({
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
    porCamion.set(v.camionId, arr);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-semibold mb-1">Camiones</h1>
          <p className="text-sm" style={{ color: "#6b8099" }}>
            Flota registrada y desempeño del mes actual.
          </p>
        </div>
      </div>

      <div className="rounded-card border bg-white overflow-hidden mb-6" style={{ borderColor: "#dde5ed" }}>
        <div className="table-scroll">
          <table>
            <thead>
              <tr style={{ background: "#f6f8fa" }}>
                <th className={th} style={{ color: "#42596f" }}>Placa</th>
                <th className={th} style={{ color: "#42596f" }}>Modelo</th>
                <th className={th} style={{ color: "#42596f" }}>Estado</th>
                <th className={th} style={{ color: "#42596f" }}>Viajes del mes</th>
                <th className={th} style={{ color: "#42596f" }}>Millas del mes</th>
                <th className={th} style={{ color: "#42596f" }}>Ingresos</th>
                <th className={th} style={{ color: "#42596f" }}>Ganancia</th>
                <th className={th} style={{ color: "#42596f" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {camiones.map((c) => {
                const agg = agregarViajes(porCamion.get(c.id) ?? []);
                return (
                  <tr key={c.id} className="border-t" style={{ borderColor: "#dde5ed" }}>
                    <td className={`${td} font-num font-medium`}>{c.placa}</td>
                    <td className={td} style={{ color: "#42596f" }}>{c.modelo ?? "—"}</td>
                    <td className={td}>
                      <EstadoPill estado={c.estado} />
                    </td>
                    <td className={`${td} font-num`}>{agg.cargas}</td>
                    <td className={`${td} font-num`}>{fmtMiles(agg.millas)}</td>
                    <td className={`${td} font-num`}>{fmtMoney(agg.ingreso)}</td>
                    <td
                      className={`${td} font-num font-medium`}
                      style={{ color: agg.ganancia >= 0 ? "#2f6d43" : "#a83232" }}
                    >
                      {fmtMoney(agg.ganancia)}
                    </td>
                    <td className={td}>
                      <div className="flex items-center gap-3">
                        <Link href={`/camiones/${c.id}`} className="text-xs font-medium" style={{ color: "#1d3a5c" }}>
                          Ficha
                        </Link>
                        <form action={toggleCamionEstado.bind(null, c.id, c.estado)}>
                          <button type="submit" className="text-xs font-medium" style={{ color: "#42596f" }}>
                            {c.estado === "activo" ? "Desactivar" : "Activar"}
                          </button>
                        </form>
                        <form action={deleteCamion.bind(null, c.id)}>
                          <button type="submit" className="text-xs font-medium" style={{ color: "#a83232" }}>
                            Eliminar
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {camiones.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-sm" style={{ color: "#8496a8" }}>
                    Sin camiones registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-card border bg-white p-5" style={{ borderColor: "#dde5ed" }}>
        <h3 className="text-sm font-semibold mb-3">Agregar camión</h3>
        <form action={createCamion} className="flex flex-wrap gap-3 items-end">
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Placa
            <input name="placa" required className={inputClass} style={inputStyle} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Modelo
            <input name="modelo" className={inputClass} style={inputStyle} />
          </label>
          <button
            type="submit"
            className="rounded-std px-4 min-h-[40px] text-sm font-medium text-white"
            style={{ background: "#1d3a5c" }}
          >
            Agregar
          </button>
        </form>
      </div>
    </div>
  );
}
