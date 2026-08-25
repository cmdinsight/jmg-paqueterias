"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";

// Barra de filtros genérica basada en query params. Cada <select>/<input>
// controlado navega a la misma ruta con el parámetro actualizado, así el
// server component vuelve a renderizar con los datos filtrados.
export default function FilterBar({ children }: { children: React.ReactNode }) {
  return <div className="no-print flex flex-wrap gap-3 items-end mb-5">{children}</div>;
}

export function useSetParam() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`${pathname}?${params.toString()}`);
  };
}

export function FilterField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium" style={{ color: "#42596f" }}>
      {label}
      {children}
    </label>
  );
}

export const inputClass =
  "rounded-std border px-3 py-2 text-sm min-h-[44px] md:min-h-0 bg-white";
export const inputStyle = { borderColor: "#dde5ed", color: "#0f2033" };
