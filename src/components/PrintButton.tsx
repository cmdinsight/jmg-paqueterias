"use client";

export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="no-print rounded-std px-5 py-2 text-sm font-medium text-white"
      style={{ background: "#1d3a5c" }}
    >
      Exportar a PDF / Imprimir
    </button>
  );
}
