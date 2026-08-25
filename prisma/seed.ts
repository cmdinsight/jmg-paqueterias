import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function mesActual(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function fechaEnMes(mes: string, dia: number): Date {
  const [y, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, dia));
}

async function main() {
  const mes = mesActual();

  const [c1, c2, c3] = await Promise.all([
    prisma.camion.create({ data: { placa: "TX-4821", modelo: "Freightliner Cascadia", estado: "activo" } }),
    prisma.camion.create({ data: { placa: "TX-5590", modelo: "Kenworth T680", estado: "activo" } }),
    prisma.camion.create({ data: { placa: "TX-2214", modelo: "Volvo VNL", estado: "inactivo" } }),
  ]);

  const [d1, d2, d3] = await Promise.all([
    prisma.chofer.create({
      data: { nombre: "Carlos", apellido: "Martínez", doc: "40123456", licencia: "CDL-A-9981", telefono: "555-0101", estado: "activo" },
    }),
    prisma.chofer.create({
      data: { nombre: "Luis", apellido: "Fernández", doc: "40223344", licencia: "CDL-A-7723", telefono: "555-0102", estado: "activo" },
    }),
    prisma.chofer.create({
      data: { nombre: "Miguel", apellido: "Torres", doc: "40334455", licencia: "CDL-A-5510", telefono: "555-0103", estado: "activo" },
    }),
  ]);

  const viajesData = [
    { carga: "CG-1001", dia: 2, camionId: c1.id, choferId: d1.id, mIni: 100200, mFin: 100650, diesel: 210, ingreso: 1800, pagoChofer: 450 },
    { carga: "CG-1002", dia: 5, camionId: c2.id, choferId: d2.id, mIni: 88010, mFin: 88520, diesel: 260, ingreso: 2100, pagoChofer: 520 },
    { carga: "CG-1003", dia: 8, camionId: c1.id, choferId: d1.id, mIni: 100650, mFin: 100980, diesel: 150, ingreso: 1200, pagoChofer: 300 },
    { carga: "CG-1004", dia: 11, camionId: c2.id, choferId: d3.id, mIni: 88520, mFin: 89100, diesel: 300, ingreso: 1600, pagoChofer: 500 },
    { carga: "CG-1005", dia: 15, camionId: c1.id, choferId: d1.id, mIni: 100980, mFin: 101400, diesel: 220, ingreso: 2400, pagoChofer: 480 },
    { carga: "CG-1006", dia: 18, camionId: c2.id, choferId: d2.id, mIni: 89100, mFin: 89610, diesel: 280, ingreso: 1900, pagoChofer: 510 },
  ];

  for (const v of viajesData) {
    await prisma.viaje.create({
      data: {
        carga: v.carga,
        fecha: fechaEnMes(mes, v.dia),
        camionId: v.camionId,
        choferId: v.choferId,
        mIni: v.mIni,
        mFin: v.mFin,
        diesel: v.diesel,
        ingreso: v.ingreso,
        pagoChofer: v.pagoChofer,
        obs: "Registro de ejemplo (seed)",
      },
    });
  }

  await prisma.gastoViaje.create({
    data: { fecha: fechaEnMes(mes, 10), tipo: "Mantenimiento", desc: "Cambio de aceite", monto: 180, camionId: c1.id },
  });

  await prisma.gastoFijo.createMany({
    data: [
      { mes, tipo: "Seguros", desc: "Póliza flota", monto: 650, recurrente: true },
      { mes, tipo: "Alquiler", desc: "Patio de camiones", monto: 900, recurrente: true },
      { mes, tipo: "Plataforma/software", desc: "Suscripción GPS", monto: 120, recurrente: true },
    ],
  });

  console.log("Seed completo para el mes", mes);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
