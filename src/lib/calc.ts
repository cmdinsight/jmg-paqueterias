// Lógica de cálculo del negocio. Debe replicar exactamente las fórmulas del
// diseño de referencia (JMG Paqueterias.dc.html) — ver handoff del proyecto.

export type ViajeInput = {
  id: string;
  fecha: string; // YYYY-MM-DD
  camionId: string;
  choferId: string;
  mIni: number;
  mFin: number;
  diesel: number;
  ingreso: number;
  pagoChofer: number;
};

export type SemaforoEstado = "perdida" | "bajo" | "rentable" | "sin-datos";

export const SEMAFORO_COLORS: Record<SemaforoEstado, { text: string; bg: string; label: string }> = {
  perdida: { text: "#a83232", bg: "#fbeaea", label: "Pérdida" },
  bajo: { text: "#8a6a1f", bg: "#fdf4e0", label: "Bajo margen" },
  rentable: { text: "#2f6d43", bg: "#e6f0e8", label: "Rentable" },
  "sin-datos": { text: "#6b8099", bg: "#f0f3f6", label: "Sin datos" },
};

export function millasRecorridas(mIni: number, mFin: number): number {
  return Math.max(0, (mFin || 0) - (mIni || 0));
}

export function gananciaViaje(v: Pick<ViajeInput, "ingreso" | "pagoChofer" | "diesel">): number {
  return (v.ingreso || 0) - (v.pagoChofer || 0) - (v.diesel || 0);
}

export function margenViaje(v: Pick<ViajeInput, "ingreso" | "pagoChofer" | "diesel">): number {
  const ingreso = v.ingreso || 0;
  return ingreso ? gananciaViaje(v) / ingreso : 0;
}

export function semaforoViaje(v: Pick<ViajeInput, "ingreso" | "pagoChofer" | "diesel">): SemaforoEstado {
  if (!v.ingreso) return "sin-datos";
  const margen = margenViaje(v);
  if (margen < 0) return "perdida";
  if (margen < 0.15) return "bajo";
  return "rentable";
}

export type Agregado = {
  cargas: number;
  millas: number;
  diesel: number;
  ingreso: number;
  pagoChofer: number;
  costos: number;
  ganancia: number;
  margen: number;
  millasPorCarga: number;
  gastoPorMilla: number;
  costoPorMilla: number;
  gananciaPorMilla: number;
  gananciaPorCarga: number;
};

export function agregarViajes(viajes: ViajeInput[]): Agregado {
  const cargas = viajes.length;
  const millas = viajes.reduce((s, v) => s + millasRecorridas(v.mIni, v.mFin), 0);
  const diesel = viajes.reduce((s, v) => s + (v.diesel || 0), 0);
  const ingreso = viajes.reduce((s, v) => s + (v.ingreso || 0), 0);
  const pagoChofer = viajes.reduce((s, v) => s + (v.pagoChofer || 0), 0);
  const costos = diesel + pagoChofer;
  const ganancia = ingreso - costos;
  return {
    cargas,
    millas,
    diesel,
    ingreso,
    pagoChofer,
    costos,
    ganancia,
    margen: ingreso ? ganancia / ingreso : 0,
    millasPorCarga: cargas ? millas / cargas : 0,
    gastoPorMilla: millas ? diesel / millas : 0,
    costoPorMilla: millas ? costos / millas : 0,
    gananciaPorMilla: millas ? ganancia / millas : 0,
    gananciaPorCarga: cargas ? ganancia / cargas : 0,
  };
}

export type GastoFijoInput = {
  mes: string; // YYYY-MM
  monto: number;
  recurrente: boolean;
  hasta: string | null;
};

// Un gasto fijo aplica al mes filtrado si coincide exactamente, o si es
// recurrente y el mes filtrado cae dentro de [mes, hasta] (hasta null = sin límite).
export function gastoFijoAplicaEnMes(g: GastoFijoInput, mesFiltro: string): boolean {
  if (g.mes === mesFiltro) return true;
  if (!g.recurrente) return false;
  if (g.mes > mesFiltro) return false;
  if (g.hasta && g.hasta < mesFiltro) return false;
  return true;
}

export function sumaGastosFijosEnMes(fijos: GastoFijoInput[], mesFiltro: string): number {
  return fijos.filter((g) => gastoFijoAplicaEnMes(g, mesFiltro)).reduce((s, g) => s + (g.monto || 0), 0);
}

export type ContabilidadResumen = {
  ingresos: number;
  costosOperativos: number;
  otrosGastos: number;
  gastosFijos: number;
  costoTotal: number;
  gananciaBruta: number;
  gananciaNeta: number;
  margenNeto: number;
  pctGastosFijos: number;
  puntoDeEquilibrio: number | null;
  ingresoPromedioPorViaje: number;
  costoPromedioPorViaje: number;
  gananciaPromedioPorViaje: number;
  ingresoPorMilla: number;
  costoPorMilla: number;
  gananciaPorMilla: number;
};

export function resumenContabilidad(
  viajes: ViajeInput[],
  otrosGastosMonto: number,
  gastosFijosMonto: number
): ContabilidadResumen {
  const agg = agregarViajes(viajes);
  const costoTotal = agg.costos + otrosGastosMonto + gastosFijosMonto;
  const gananciaBruta = agg.ingreso - agg.costos;
  const gananciaNeta = gananciaBruta - otrosGastosMonto - gastosFijosMonto;
  const margenNeto = agg.ingreso ? gananciaNeta / agg.ingreso : 0;
  const pctGastosFijos = agg.ingreso ? gastosFijosMonto / agg.ingreso : 0;

  const gananciaBrutaPromedioPorViaje = agg.cargas ? gananciaBruta / agg.cargas : 0;
  const puntoDeEquilibrio =
    gananciaBrutaPromedioPorViaje > 0
      ? Math.ceil((gastosFijosMonto + otrosGastosMonto) / gananciaBrutaPromedioPorViaje)
      : null;

  return {
    ingresos: agg.ingreso,
    costosOperativos: agg.costos,
    otrosGastos: otrosGastosMonto,
    gastosFijos: gastosFijosMonto,
    costoTotal,
    gananciaBruta,
    gananciaNeta,
    margenNeto,
    pctGastosFijos,
    puntoDeEquilibrio,
    ingresoPromedioPorViaje: agg.cargas ? agg.ingreso / agg.cargas : 0,
    costoPromedioPorViaje: agg.cargas ? agg.costos / agg.cargas : 0,
    gananciaPromedioPorViaje: gananciaBrutaPromedioPorViaje,
    ingresoPorMilla: agg.millas ? agg.ingreso / agg.millas : 0,
    costoPorMilla: agg.costoPorMilla,
    gananciaPorMilla: agg.gananciaPorMilla,
  };
}

export type Alerta = { tipo: string; severidad: "roja" | "amarilla"; mensaje: string };

export function calcularAlertas(params: {
  viajes: ViajeInput[];
  porCamion: { placa: string; costos: number; ingreso: number }[];
  pctGastosFijos: number;
  margenNeto: number;
  ingresos: number;
}): Alerta[] {
  const alertas: Alerta[] = [];

  const conPerdida = params.viajes.filter((v) => v.ingreso > 0 && gananciaViaje(v) < 0);
  if (conPerdida.length) {
    alertas.push({
      tipo: "Pérdida",
      severidad: "roja",
      mensaje: `${conPerdida.length} viaje(s) con pérdida registrada.`,
    });
  }

  const margenBajo = params.viajes.filter((v) => v.ingreso > 0 && margenViaje(v) >= 0 && margenViaje(v) < 0.15);
  if (margenBajo.length) {
    alertas.push({
      tipo: "Margen bajo",
      severidad: "amarilla",
      mensaje: `${margenBajo.length} viaje(s) con margen menor al 15%.`,
    });
  }

  const costoAlto = params.porCamion.filter((c) => c.ingreso > 0 && c.costos / c.ingreso > 0.85);
  if (costoAlto.length) {
    alertas.push({
      tipo: "Costo alto",
      severidad: "roja",
      mensaje: `${costoAlto.length} camión(es) con costos por encima del 85% de sus ingresos.`,
    });
  }

  if (params.pctGastosFijos > 0.3) {
    alertas.push({
      tipo: "Gastos fijos",
      severidad: "amarilla",
      mensaje: `Los gastos fijos representan más del 30% de los ingresos (límite recomendado).`,
    });
  }

  if (params.ingresos > 0 && params.margenNeto < 0.1) {
    alertas.push({
      tipo: "Margen neto",
      severidad: params.margenNeto < 0 ? "roja" : "amarilla",
      mensaje: `El margen neto está por debajo del 10% recomendado.`,
    });
  }

  return alertas;
}
