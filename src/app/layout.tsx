import type { Metadata } from "next";
import Sidebar from "@/components/Sidebar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Paqueterías JMG — Sistema administrativo",
  description: "Registro y control de camiones, choferes, viajes y contabilidad.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <div className="flex flex-col md:flex-row min-h-screen">
          <Sidebar />
          <main className="flex-1 min-w-0 px-4 py-5 md:px-8 md:py-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
