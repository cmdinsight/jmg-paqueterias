// Normaliza el nombre de las variables de entorno de la base de datos antes del build.
//
// Cuando conectas Neon a este proyecto desde la pestaña "Storage" de Vercel,
// la integración crea automáticamente variables de entorno — pero el nombre
// exacto varía según la versión de la integración (DATABASE_URL,
// DATABASE_URL_UNPOOLED, POSTGRES_URL, POSTGRES_PRISMA_URL, etc). Este script
// las detecta y las vuelca a DATABASE_URL / DIRECT_URL, que es lo que
// prisma/schema.prisma espera, escribiendo un archivo .env que tanto Prisma
// como Next.js leen automáticamente en build y en runtime.
//
// Si todavía no existe ninguna base de datos conectada, este script no hace
// nada (no falla el build) — las páginas que consultan la base de datos
// simplemente no funcionarán hasta que la conectes.

import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const POOLED_CANDIDATES = ["DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL"];
const DIRECT_CANDIDATES = ["DIRECT_URL", "DATABASE_URL_UNPOOLED", "POSTGRES_URL_NON_POOLING"];

function firstDefined(names) {
  for (const name of names) {
    const value = process.env[name];
    if (value) return value;
  }
  return null;
}

const pooled = firstDefined(POOLED_CANDIDATES);
const direct = firstDefined(DIRECT_CANDIDATES) ?? pooled;

if (!pooled) {
  console.log("[prepare-env] No hay ninguna base de datos conectada todavía (sin DATABASE_URL). Se omite.");
  process.exit(0);
}

const lines = [`DATABASE_URL="${pooled}"`, `DIRECT_URL="${direct}"`];

const envPath = join(process.cwd(), ".env");
let existing = "";
if (existsSync(envPath)) {
  existing = readFileSync(envPath, "utf-8");
}

// No pisar un .env local ya configurado a mano (desarrollo); solo agregar lo que falte.
const merged = lines.filter((line) => !existing.includes(line.split("=")[0] + "=")).join("\n");
writeFileSync(envPath, existing + (existing && merged ? "\n" : "") + merged + "\n");

console.log("[prepare-env] DATABASE_URL/DIRECT_URL listos.");
