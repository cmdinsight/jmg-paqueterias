"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/constants";

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      className="no-print flex flex-col md:w-sidebar md:h-screen md:sticky md:top-0 shrink-0 w-full flex-row md:flex-col flex-wrap"
      style={{ background: "#0f2033", color: "#dbe4ee" }}
    >
      <div className="flex items-center gap-3 px-5 py-5 w-full md:border-b" style={{ borderColor: "#23394f" }}>
        <Image
          src="/logo-jmg.jpeg"
          alt="Logo JMG"
          width={46}
          height={46}
          className="rounded-full object-cover shrink-0"
        />
        <span className="font-semibold text-white leading-tight">Paqueterías JMG</span>
      </div>

      <nav className="flex md:flex-col flex-row flex-wrap gap-1 px-3 py-3 w-full">
        {NAV_ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-std px-3 py-2 text-sm font-medium transition-colors"
              style={{
                background: active ? "#1d3a5c" : "transparent",
                color: active ? "#ffffff" : "#dbe4ee",
              }}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
