"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}
function num(fd: FormData, key: string): number {
  const v = parseFloat(String(fd.get(key) ?? ""));
  return isNaN(v) ? 0 : v;
}
function optStr(fd: FormData, key: string): string | null {
  const v = str(fd, key);
  return v.length ? v : null;
}

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/camiones");
  revalidatePath("/choferes");
  revalidatePath("/viajes");
  revalidatePath("/hoja-mensual");
  revalidatePath("/historial");
  revalidatePath("/contabilidad");
  revalidatePath("/gastos-empresa");
}

// ---------- Camiones ----------

export async function createCamion(fd: FormData) {
  const placa = str(fd, "placa");
  if (!placa) throw new Error("La placa es obligatoria.");
  await prisma.camion.create({
    data: { placa, modelo: optStr(fd, "modelo") },
  });
  revalidateAll();
}

export async function toggleCamionEstado(id: string, estadoActual: "activo" | "inactivo") {
  "use server";
  await prisma.camion.update({
    where: { id },
    data: { estado: estadoActual === "activo" ? "inactivo" : "activo" },
  });
  revalidateAll();
}

export async function deleteCamion(id: string) {
  "use server";
  await prisma.camion.delete({ where: { id } });
  revalidateAll();
}

// ---------- Choferes ----------

export async function createChofer(fd: FormData) {
  const nombre = str(fd, "nombre");
  const apellido = str(fd, "apellido");
  if (!nombre || !apellido) throw new Error("Nombre y apellido son obligatorios.");
  await prisma.chofer.create({
    data: {
      nombre,
      apellido,
      doc: optStr(fd, "doc"),
      licencia: optStr(fd, "licencia"),
      telefono: optStr(fd, "telefono"),
    },
  });
  revalidateAll();
}

export async function toggleChoferEstado(id: string, estadoActual: "activo" | "inactivo") {
  "use server";
  await prisma.chofer.update({
    where: { id },
    data: { estado: estadoActual === "activo" ? "inactivo" : "activo" },
  });
  revalidateAll();
}

export async function deleteChofer(id: string) {
  "use server";
  await prisma.chofer.delete({ where: { id } });
  revalidateAll();
}

// ---------- Viajes ----------

export async function saveViaje(fd: FormData) {
  const carga = str(fd, "carga");
  const fecha = str(fd, "fecha");
  const camionId = str(fd, "camionId");
  const choferId = str(fd, "choferId");
  const mIni = num(fd, "mIni");
  const mFin = num(fd, "mFin");
  const viajeId = optStr(fd, "viajeId");

  if (!carga) throw new Error("El número de carga es obligatorio.");
  if (!camionId) throw new Error("Selecciona un camión.");
  if (!choferId) throw new Error("Selecciona un chofer.");
  if (mFin < mIni) throw new Error("Las millas finales no pueden ser menores que las iniciales.");

  const data = {
    carga,
    fecha: new Date(fecha),
    camionId,
    choferId,
    mIni,
    mFin,
    diesel: num(fd, "diesel"),
    ingreso: num(fd, "ingreso"),
    pagoChofer: num(fd, "pagoChofer"),
    obs: optStr(fd, "obs"),
  };

  if (viajeId) {
    await prisma.viaje.update({ where: { id: viajeId }, data });
  } else {
    await prisma.viaje.create({ data });
  }
  revalidateAll();
}

export async function deleteViaje(id: string) {
  "use server";
  await prisma.viaje.delete({ where: { id } });
  revalidateAll();
}

// ---------- Gastos por viaje ----------

export async function createGastoViaje(fd: FormData) {
  const tipo = str(fd, "tipo");
  const fecha = str(fd, "fecha");
  const monto = num(fd, "monto");
  if (!tipo || !fecha || !monto) throw new Error("Fecha, tipo y monto son obligatorios.");
  await prisma.gastoViaje.create({
    data: {
      fecha: new Date(fecha),
      tipo,
      monto,
      desc: optStr(fd, "desc"),
      camionId: optStr(fd, "camionId"),
      viajeId: optStr(fd, "viajeId"),
    },
  });
  revalidateAll();
}

export async function deleteGastoViaje(id: string) {
  "use server";
  await prisma.gastoViaje.delete({ where: { id } });
  revalidateAll();
}

// ---------- Gastos fijos ----------

export async function createGastoFijo(fd: FormData) {
  const mes = str(fd, "mes");
  const tipo = str(fd, "tipo");
  const monto = num(fd, "monto");
  if (!mes || !tipo || !monto) throw new Error("Mes, tipo y monto son obligatorios.");
  await prisma.gastoFijo.create({
    data: {
      mes,
      tipo,
      monto,
      desc: optStr(fd, "desc"),
      recurrente: fd.get("recurrente") === "on",
    },
  });
  revalidateAll();
}

export async function duplicarGastoFijo(id: string, mesActual: string) {
  "use server";
  const original = await prisma.gastoFijo.findUniqueOrThrow({ where: { id } });
  await prisma.gastoFijo.create({
    data: {
      mes: mesActual,
      tipo: original.tipo,
      desc: original.desc,
      monto: original.monto,
      recurrente: false,
      hasta: null,
    },
  });
  revalidateAll();
}

export async function cancelarRecurrencia(id: string, mesActual: string) {
  "use server";
  await prisma.gastoFijo.update({ where: { id }, data: { hasta: mesActual } });
  revalidateAll();
}

export async function deleteGastoFijo(id: string) {
  "use server";
  await prisma.gastoFijo.delete({ where: { id } });
  revalidateAll();
}
