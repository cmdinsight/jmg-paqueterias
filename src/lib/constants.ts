export const TIPOS_GASTO_VIAJE = ["Reparaciones", "Mantenimiento", "Seguros", "Administración", "Otros"] as const;

export const COLOR_GASTO_VIAJE: Record<string, string> = {
  Reparaciones: "#2f6fb0",
  Mantenimiento: "#5b8fc4",
  Seguros: "#87acd3",
  Administración: "#b0c7db",
  Otros: "#cdd9e4",
};

export const TIPOS_GASTO_FIJO = [
  "Seguros",
  "Alquiler",
  "Sueldos administrativos",
  "Servicios",
  "Impuestos",
  "Plataforma/software",
  "Otros",
] as const;

export const COLOR_GASTO_FIJO: Record<string, string> = {
  Seguros: "#2f6fb0",
  Alquiler: "#4b83bd",
  "Sueldos administrativos": "#6c9bcc",
  Servicios: "#8db2d9",
  Impuestos: "#a9c5e2",
  "Plataforma/software": "#c3d6ea",
  Otros: "#dbe5ef",
};

export const NAV_ITEMS = [
  { href: "/", label: "Panel general" },
  { href: "/camiones", label: "Camiones" },
  { href: "/choferes", label: "Choferes" },
  { href: "/viajes", label: "Registro de viajes" },
  { href: "/hoja-mensual", label: "Hoja mensual" },
  { href: "/historial", label: "Historial" },
  { href: "/contabilidad", label: "Contabilidad" },
  { href: "/gastos-empresa", label: "Gastos de empresa" },
] as const;
