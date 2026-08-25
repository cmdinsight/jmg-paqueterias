import Link from "next/link";
import { prisma } from "@/lib/db";
import { gananciaViaje } from "@/lib/calc";
import { fmtMoney, mesActual, mesRange } from "@/lib/format";
import { EstadoPill } from "@/components/Pill";
import { inputClass, inputStyle } from "@/components/FilterBar";
import { createChofer, toggleChoferEstado, deleteChofer } from "@/lib/actions";

export const dynamic = "force-dynamic";

const th = "text-left text-xs font-semibold px-4 py-3 whitespace-nowrap";
const td = "px-4 py-3 whitespace-nowrap";

export default async function ChoferesPage() {
  const mes = mesActual();
  const { gte, lt } = mesRange(mes);

  const [choferes, viajesMes] = await Promise.all([
    prisma.chofer.findMany({ orderBy: [{ nombre: "asc" }, { apellido: "asc" }] }),
    prisma.viaje.findMany({ where: { fecha: { gte, lt } } }),
  ]);

  type Resumen = { cargas: number; pagoChofer: number; ganancia: number };
  const porChofer = new Map<string, Resumen>();
  for (const v of viajesMes) {
    const r = porChofer.get(v.choferId) ?? { cargas: 0, pagoChofer: 0, ganancia: 0 };
    r.cargas += 1;
    r.pagoChofer += v.pagoChofer;
    r.ganancia += gananciaViaje(v);
    porChofer.set(v.choferId, r);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-semibold mb-1">Choferes</h1>
          <p className="text-sm" style={{ color: "#6b8099" }}>
            Personal registrado y desempeño del mes actual.
          </p>
        </div>
      </div>

      <div className="rounded-card border bg-white overflow-hidden mb-6" style={{ borderColor: "#dde5ed" }}>
        <div className="table-scroll">
          <table>
            <thead>
              <tr style={{ background: "#f6f8fa" }}>
                <th className={th} style={{ color: "#42596f" }}>Nombre</th>
                <th className={th} style={{ color: "#42596f" }}>Documento</th>
                <th className={th} style={{ color: "#42596f" }}>Licencia</th>
                <th className={th} style={{ color: "#42596f" }}>Teléfono</th>
                <th className={th} style={{ color: "#42596f" }}>Estado</th>
                <th className={th} style={{ color: "#42596f" }}>Cargas del mes</th>
                <th className={th} style={{ color: "#42596f" }}>Ganó</th>
                <th className={th} style={{ color: "#42596f" }}>Generó</th>
                <th className={th} style={{ color: "#42596f" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {choferes.map((ch) => {
                const r = porChofer.get(ch.id) ?? { cargas: 0, pagoChofer: 0, ganancia: 0 };
                return (
                  <tr key={ch.id} className="border-t" style={{ borderColor: "#dde5ed" }}>
                    <td className={`${td} font-medium`}>{ch.nombre} {ch.apellido}</td>
                    <td className={`${td} font-num`} style={{ color: "#42596f" }}>{ch.doc ?? "—"}</td>
                    <td className={`${td} font-num`} style={{ color: "#42596f" }}>{ch.licencia ?? "—"}</td>
                    <td className={`${td} font-num`} style={{ color: "#42596f" }}>{ch.telefono ?? "—"}</td>
                    <td className={td}>
                      <EstadoPill estado={ch.estado} />
                    </td>
                    <td className={`${td} font-num`}>{r.cargas}</td>
                    <td className={`${td} font-num`}>{fmtMoney(r.pagoChofer)}</td>
                    <td
                      className={`${td} font-num font-medium`}
                      style={{ color: r.ganancia >= 0 ? "#2f6d43" : "#a83232" }}
                    >
                      {fmtMoney(r.ganancia)}
                    </td>
                    <td className={td}>
                      <div className="flex items-center gap-3">
                        <Link href={`/choferes/${ch.id}`} className="text-xs font-medium" style={{ color: "#1d3a5c" }}>
                          Ficha
                        </Link>
                        <form action={toggleChoferEstado.bind(null, ch.id, ch.estado)}>
                          <button type="submit" className="text-xs font-medium" style={{ color: "#42596f" }}>
                            {ch.estado === "activo" ? "Desactivar" : "Activar"}
                          </button>
                        </form>
                        <form action={deleteChofer.bind(null, ch.id)}>
                          <button type="submit" className="text-xs font-medium" style={{ color: "#a83232" }}>
                            Eliminar
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {choferes.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-sm" style={{ color: "#8496a8" }}>
                    Sin choferes registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-card border bg-white p-5" style={{ borderColor: "#dde5ed" }}>
        <h3 className="text-sm font-semibold mb-3">Agregar chofer</h3>
        <form action={createChofer} className="flex flex-wrap gap-3 items-end">
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Nombre
            <input name="nombre" required className={inputClass} style={inputStyle} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Apellido
            <input name="apellido" required className={inputClass} style={inputStyle} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Documento
            <input name="doc" className={inputClass} style={inputStyle} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Licencia
            <input name="licencia" className={inputClass} style={inputStyle} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Teléfono
            <input name="telefono" className={inputClass} style={inputStyle} />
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
