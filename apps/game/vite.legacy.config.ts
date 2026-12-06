import { defineConfig } from "vite";

// Developer-only Babylon preview bundle. The normal production build uses
// vite.config.ts and ships only the PlayCanvas runtime.
export default defineConfig({
  base: "./",
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true
  },
  build: {
    target: "es2022",
    sourcemap: false,
    outDir: "dist-legacy-previews",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: "index.html",
        playcanvas: "playcanvas.html",
        circlePreview: "circle-preview.html",
        stationPreview: "station-preview.html",
        transportPreview: "transport-preview.html",
        greaterAccraTransportPreview: "greater-accra-transport-preview.html"
      }
    }
  }
});
