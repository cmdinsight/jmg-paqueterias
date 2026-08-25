import { PrismaClient } from "@prisma/client";

// Red de seguridad en runtime: si la integración de Neon en Vercel inyectó la
// URL de conexión bajo otro nombre (POSTGRES_URL, POSTGRES_PRISMA_URL, etc.),
// la exponemos como DATABASE_URL antes de construir el cliente. Ver también
// scripts/prepare-env.mjs, que hace lo mismo en tiempo de build.
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL || "";
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
