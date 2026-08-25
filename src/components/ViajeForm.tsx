"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { saveViaje } from "@/lib/actions";
import { millasRecorridas, gananciaViaje, margenViaje, semaforoViaje, SEMAFORO_COLORS } from "@/lib/calc";
import { fmtMoney, fmtMiles, fmtPct } from "@/lib/format";
import { SemaforoPill } from "@/components/Pill";
import Card from "@/components/Card";
import { inputClass, inputStyle } from "@/components/FilterBar";

type CamionOpt = { id: string; placa: string };
type ChoferOpt = { id: string; nombre: string; apellido: string };

type ViajeEditar = {
  id: string;
  carga: string;
  fecha: string; // YYYY-MM-DD
  camionId: string;
  choferId: string;
  mIni: number;
  mFin: number;
  diesel: number;
  ingreso: number;
  pagoChofer: number;
  obs: string | null;
};

function hoyISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function ViajeForm({
  camiones,
  choferes,
  viajeEditar,
}: {
  camiones: CamionOpt[];
  choferes: ChoferOpt[];
  viajeEditar: ViajeEditar | null;
}) {
  const [carga, setCarga] = useState(viajeEditar?.carga ?? "");
  const [fecha, setFecha] = useState(viajeEditar?.fecha ?? hoyISO());
  const [camionId, setCamionId] = useState(viajeEditar?.camionId ?? "");
  const [choferId, setChoferId] = useState(viajeEditar?.choferId ?? "");
  const [mIni, setMIni] = useState(viajeEditar ? String(viajeEditar.mIni) : "");
  const [mFin, setMFin] = useState(viajeEditar ? String(viajeEditar.mFin) : "");
  const [diesel, setDiesel] = useState(viajeEditar ? String(viajeEditar.diesel) : "");
  const [ingreso, setIngreso] = useState(viajeEditar ? String(viajeEditar.ingreso) : "");
  const [pagoChofer, setPagoChofer] = useState(viajeEditar ? String(viajeEditar.pagoChofer) : "");
  const [obs, setObs] = useState(viajeEditar?.obs ?? "");
  const [touched, setTouched] = useState(false);

  const mIniNum = parseFloat(mIni) || 0;
  const mFinNum = parseFloat(mFin) || 0;
  const dieselNum = parseFloat(diesel) || 0;
  const ingresoNum = parseFloat(ingreso) || 0;
  const pagoChoferNum = parseFloat(pagoChofer) || 0;

  const millas = millasRecorridas(mIniNum, mFinNum);
  const ganancia = gananciaViaje({ ingreso: ingresoNum, pagoChofer: pagoChoferNum, diesel: dieselNum });
  const margen = margenViaje({ ingreso: ingresoNum, pagoChofer: pagoChoferNum, diesel: dieselNum });
  const semaforo = semaforoViaje({ ingreso: ingresoNum, pagoChofer: pagoChoferNum, diesel: dieselNum });
  const colors = SEMAFORO_COLORS[semaforo];

  const errors: string[] = [];
  if (!carga.trim()) errors.push("El número de carga es obligatorio.");
  if (!camionId) errors.push("Selecciona un camión.");
  if (!choferId) errors.push("Selecciona un chofer.");
  if (mFinNum < mIniNum) errors.push("Las millas finales no pueden ser menores que las iniciales.");
  const isValid = errors.length === 0;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    setTouched(true);
    if (!isValid) e.preventDefault();
  }

  function handleReset() {
    setCarga("");
    setFecha(hoyISO());
    setCamionId("");
    setChoferId("");
    setMIni("");
    setMFin("");
    setDiesel("");
    setIngreso("");
    setPagoChofer("");
    setObs("");
    setTouched(false);
  }

  return (
    <form action={saveViaje} onSubmit={handleSubmit} className="grid gap-6 mb-8">
      <input type="hidden" name="viajeId" value={viajeEditar?.id ?? ""} />

      <Card title={viajeEditar ? "Editar viaje" : "Nuevo viaje"}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Número de carga
            <input
              type="text"
              name="carga"
              value={carga}
              onChange={(e) => setCarga(e.target.value)}
              className={inputClass}
              style={inputStyle}
              placeholder="Ej. C-10234"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Fecha
            <input
              type="date"
              name="fecha"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              className={`${inputClass} font-num`}
              style={inputStyle}
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Camión
            <select
              name="camionId"
              value={camionId}
              onChange={(e) => setCamionId(e.target.value)}
              className={inputClass}
              style={inputStyle}
            >
              <option value="">Selecciona un camión</option>
              {camiones.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.placa}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Chofer
            <select
              name="choferId"
              value={choferId}
              onChange={(e) => setChoferId(e.target.value)}
              className={inputClass}
              style={inputStyle}
            >
              <option value="">Selecciona un chofer</option>
              {choferes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.apellido}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Millas iniciales
            <input
              type="number"
              step="any"
              name="mIni"
              value={mIni}
              onChange={(e) => setMIni(e.target.value)}
              className={`${inputClass} font-num`}
              style={inputStyle}
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Millas finales
            <input
              type="number"
              step="any"
              name="mFin"
              value={mFin}
              onChange={(e) => setMFin(e.target.value)}
              className={`${inputClass} font-num`}
              style={inputStyle}
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Millas recorridas
            <div
              className={`${inputClass} font-num`}
              style={{ ...inputStyle, background: "#f0f3f6", color: "#6b8099" }}
            >
              {fmtMiles(millas)}
            </div>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Gasto en diésel
            <input
              type="number"
              step="any"
              name="diesel"
              value={diesel}
              onChange={(e) => setDiesel(e.target.value)}
              className={`${inputClass} font-num`}
              style={inputStyle}
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Monto cobrado
            <input
              type="number"
              step="any"
              name="ingreso"
              value={ingreso}
              onChange={(e) => setIngreso(e.target.value)}
              className={`${inputClass} font-num`}
              style={inputStyle}
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
            Pago al chofer
            <input
              type="number"
              step="any"
              name="pagoChofer"
              value={pagoChofer}
              onChange={(e) => setPagoChofer(e.target.value)}
              className={`${inputClass} font-num`}
              style={inputStyle}
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium md:col-span-2" style={{ color: "#42596f" }}>
            Observaciones
            <textarea
              name="obs"
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              className={inputClass}
              style={{ ...inputStyle, minHeight: 72 }}
              rows={3}
            />
          </label>
        </div>
      </Card>

      <Card title="Ganancia del viaje">
        <div className="text-xs mb-3" style={{ color: "#8496a8" }}>
          Ingreso − Pago chofer − Diésel
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-num text-3xl font-semibold" style={{ color: colors.text }}>
            {fmtMoney(ganancia)}
          </span>
          <SemaforoPill text={colors.text} bg={colors.bg} label={colors.label} />
          <span className="text-sm" style={{ color: "#6b8099" }}>
            Margen:{" "}
            <span className="font-num" style={{ color: "#0f2033" }}>
              {semaforo === "sin-datos" ? "—" : fmtPct(margen)}
            </span>
          </span>
        </div>
      </Card>

      {touched && !isValid && (
        <div
          className="rounded-std border p-3 text-sm"
          style={{ borderColor: "#a83232", background: "#fbeaea", color: "#a83232" }}
        >
          <ul className="list-disc pl-5">
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="no-print flex gap-3">
        <button
          type="submit"
          disabled={!isValid}
          className="rounded-std px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
          style={{ background: "#1d3a5c" }}
        >
          {viajeEditar ? "Actualizar viaje" : "Guardar viaje"}
        </button>
        {viajeEditar ? (
          <Link
            href="/viajes"
            className="rounded-std px-5 py-2 text-sm font-medium border inline-flex items-center"
            style={{ borderColor: "#dde5ed", color: "#42596f" }}
          >
            Cancelar edición
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleReset}
            className="rounded-std px-5 py-2 text-sm font-medium border"
            style={{ borderColor: "#dde5ed", color: "#42596f" }}
          >
            Limpiar
          </button>
        )}
      </div>
    </form>
  );
}
