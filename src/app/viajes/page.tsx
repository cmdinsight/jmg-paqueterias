import Link from "next/link";
import { prisma } from "@/lib/db";
import { gananciaViaje, semaforoViaje, millasRecorridas, SEMAFORO_COLORS } from "@/lib/calc";
import { fmtMoney, fmtMiles, fmtFecha, toISODateOnly } from "@/lib/format";
import { SemaforoPill } from "@/components/Pill";
import { deleteViaje } from "@/lib/actions";
import ViajeForm from "@/components/ViajeForm";

export const dynamic = "force-dynamic";

export default async function ViajesPage({
  searchParams,
}: {
  searchParams: { edit?: string };
}) {
  const editId = searchParams.edit || undefined;

  const [camiones, choferes, ultimosViajes, viajeDb] = await Promise.all([
    prisma.camion.findMany({ select: { id: true, placa: true }, orderBy: { placa: "asc" } }),
    prisma.chofer.findMany({
      select: { id: true, nombre: true, apellido: true },
      orderBy: { nombre: "asc" },
    }),
    prisma.viaje.findMany({
      orderBy: { fecha: "desc" },
      take: 12,
      include: { camion: true, chofer: true },
    }),
    editId ? prisma.viaje.findUnique({ where: { id: editId } }) : Promise.resolve(null),
  ]);

  const viajeEditar = viajeDb
    ? {
        id: viajeDb.id,
        carga: viajeDb.carga,
        fecha: toISODateOnly(viajeDb.fecha),
        camionId: viajeDb.camionId,
        choferId: viajeDb.choferId,
        mIni: viajeDb.mIni,
        mFin: viajeDb.mFin,
        diesel: viajeDb.diesel,
        ingreso: viajeDb.ingreso,
        pagoChofer: viajeDb.pagoChofer,
        obs: viajeDb.obs,
      }
    : null;

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-5">Registro de viajes</h1>

      <ViajeForm camiones={camiones} choferes={choferes} viajeEditar={viajeEditar} />

      <h2 className="text-lg font-semibold mb-3">Últimos viajes registrados</h2>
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
                "Acciones",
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
            {ultimosViajes.length === 0 && (
              <tr>
                <td colSpan={10} className="px-3 py-6 text-center text-sm" style={{ color: "#8496a8" }}>
                  Aún no hay viajes registrados.
                </td>
              </tr>
            )}
            {ultimosViajes.map((v) => {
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
                  <td className="px-3 py-2 whitespace-nowrap">
                    <div className="no-print flex items-center gap-2">
                      <Link
                        href={`/viajes?edit=${v.id}`}
                        className="text-xs font-medium"
                        style={{ color: "#2f6fb0" }}
                      >
                        Editar
                      </Link>
                      <form action={deleteViaje.bind(null, v.id)}>
                        <button
                          type="submit"
                          className="text-xs font-medium"
                          style={{ color: "#a83232" }}
                        >
                          Eliminar
                        </button>
                      </form>
                    </div>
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
