# Paqueterías JMG — sistema administrativo

Next.js 14 (App Router) + TypeScript + Tailwind + Prisma + Postgres. Recreación en stack real del diseño de referencia (`JMG Paqueterias.dc.html`), con base de datos en vez de `localStorage`.

## Requisitos

- Node.js 18.18+ (recomendado 20 LTS)
- Una base de datos Postgres (recomendado [Neon](https://neon.tech), tier gratuito)

## Puesta en marcha

1. Instala dependencias:

   ```bash
   npm install
   ```

2. Copia `.env.example` a `.env` y pon tu connection string de Neon (o el Postgres que uses):

   ```bash
   cp .env.example .env
   ```

   En Neon: **Project → Connection Details**. Usa la conexión "pooled" para `DATABASE_URL` y la "direct" para `DIRECT_URL` (Prisma necesita la directa para migraciones).

3. Crea las tablas:

   ```bash
   npx prisma migrate dev --name init
   ```

4. Corre el servidor de desarrollo:

   ```bash
   npm run dev
   ```

   Abre http://localhost:3000

## Estructura

- `prisma/schema.prisma` — modelo de datos (Camion, Chofer, Viaje, GastoViaje, GastoFijo)
- `src/lib/calc.ts` — toda la lógica de negocio (millas, ganancia, márgenes, semáforo, alertas, punto de equilibrio)
- `src/lib/actions.ts` — Server Actions (crear/editar/eliminar registros)
- `src/lib/format.ts` — formato de moneda, millas, porcentajes, fechas y meses
- `src/app/*` — una carpeta por pantalla (Panel general, Camiones, Choferes, Registro de viajes, Hoja mensual, Historial, Contabilidad, Gastos de empresa)
- `src/components/*` — piezas de UI compartidas (KPI cards, píldoras de estado, barras de datos, filtros)

## Despliegue

Desplegado en Vercel (framework Next.js autodetectado). El único paso manual pendiente en el lado de la base de datos es conectar Neon:

1. En el proyecto de Vercel: **Storage → Connect Database → Neon → Create**.
2. Nada más — `scripts/prepare-env.mjs` detecta automáticamente el nombre de variable que use la integración (`DATABASE_URL`, `POSTGRES_PRISMA_URL`, etc.) y el build (`prisma db push`) crea las tablas solo, en cada deploy.

Cada cambio de código posterior se vuelve a desplegar de la misma forma (sin pasos manuales adicionales).

## Nota

El HTML de referencia original (`JMG Paqueterias.dc.html`, con datos en `localStorage`) queda solo como documento de diseño — esta aplicación es el reemplazo en producción con base de datos compartida.
