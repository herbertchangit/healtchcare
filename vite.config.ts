import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { copyFileSync, mkdirSync, cpSync } from "node:fs";
// Ship OCR and PDF resources with the app. No third-party runtime requests.
mkdirSync("public/ocr", { recursive: true });
for (const path of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "@tesseract.js-data/chi_tra/4.0.0_best_int/chi_tra.traineddata.gz",
  "@tesseract.js-data/chi_sim/4.0.0_best_int/chi_sim.traineddata.gz",
])
  copyFileSync("node_modules/" + path, "public/ocr/" + path.split("/").pop());
for (const dir of ["cmaps", "standard_fonts", "wasm"])
  cpSync("node_modules/pdfjs-dist/" + dir, "public/ocr/" + dir, {
    recursive: true,
  });
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    fs: {
      deny: [
        ".env",
        ".env.*",
        "**/*.docx",
        "**/uploads/**",
        "**/.git/**",
        "**/*.log",
      ],
    },
  },
});
