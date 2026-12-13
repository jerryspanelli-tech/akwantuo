import { defineConfig } from "vite";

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
    chunkSizeWarningLimit: 1400,
    rolldownOptions: {
      input: {
        main: "index.html",
        playcanvas: "playcanvas.html",
        accraRevision41Preview: "accra-revision41-preview.html"
      },
    }
  }
});
