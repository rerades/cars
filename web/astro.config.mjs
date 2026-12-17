import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

// Pages are bundled, so import.meta.dirname inside src/lib/data.ts no longer points at src/lib
// at build time. The config is not bundled: fix the data dirs here for the whole build.
process.env.CARS_DATA_DIR ||= resolve(import.meta.dirname, "../data/raw");
process.env.CARS_SOURCES_DIR ||= resolve(import.meta.dirname, "../data/sources");
process.env.CARS_IMAGES_DIR ||= resolve(import.meta.dirname, "../data/images");
// Legal notice text (PRD-008 decision 6): the page and the footer link exist only if this file has text.
process.env.CARS_LEGAL_FILE ||= resolve(import.meta.dirname, "src/content/aviso-legal.md");
// One instant for the whole build: the footer date (PRD-008 RF-6) and the day the press prices expire
// (ADR-0014, amendment of 2026-12-10, point 4). The config is evaluated once, so every page gets the
// same value even if the build crosses midnight.
process.env.CARS_BUILD_TIME ||= new Date().toISOString();

export default defineConfig({
  // Production domain (ADR-0009): canonical URLs are built from it.
  site: "https://siete3.com",
  // The toolbar would show up in the design screenshots (ADR-0024).
  devToolbar: { enabled: process.env.DESIGN_PROTO !== "1" },
  vite: {
    define: { "import.meta.env.BUILD_TIME": JSON.stringify(process.env.CARS_BUILD_TIME) },
    plugins: [tailwindcss()],
    // `data/images/` lives outside web/ (ADR-0012); components glob it through this alias.
    resolve: { alias: { "@images": process.env.CARS_IMAGES_DIR } },
  },
});
