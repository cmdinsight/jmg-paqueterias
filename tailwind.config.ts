import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: "#eef2f6",
        ink: "#0f2033",
        sidebar: {
          bg: "#0f2033",
          text: "#dbe4ee",
          sub: "#7f95ab",
          active: "#1d3a5c",
          border: "#23394f",
        },
        surface: "#ffffff",
        border: "#dde5ed",
        muted: {
          1: "#6b8099",
          2: "#42596f",
          3: "#8496a8",
        },
        accent: {
          DEFAULT: "#1d3a5c",
          hover: "#2f6fb0",
        },
        active2: { text: "#2f6d43", bg: "#e6f0e8" },
        inactive: { text: "#8a7070", bg: "#f0ecec" },
        neutral2: { text: "#6b8099", bg: "#f0f3f6" },
        warn: { text: "#8a6a1f", bg: "#fdf4e0" },
        loss: { text: "#a83232", bg: "#fbeaea" },
        loss2: { text: "#a94442", bg: "#fdf3f3" },
        tripExpense: {
          reparaciones: "#2f6fb0",
          mantenimiento: "#5b8fc4",
          seguros: "#87acd3",
          administracion: "#b0c7db",
          otros: "#cdd9e4",
        },
        fixedExpense: {
          seguros: "#2f6fb0",
          alquiler: "#4b83bd",
          sueldos: "#6c9bcc",
          servicios: "#8db2d9",
          impuestos: "#a9c5e2",
          plataforma: "#c3d6ea",
          otros: "#dbe5ef",
        },
      },
      fontFamily: {
        sans: ["Barlow", "sans-serif"],
        mono: ["IBM Plex Mono", "monospace"],
      },
      borderRadius: {
        std: "6px",
        card: "8px",
        pill: "99px",
      },
      spacing: {
        sidebar: "236px",
      },
    },
  },
  plugins: [],
};

export default config;
