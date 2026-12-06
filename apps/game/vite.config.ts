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
    rolldownOptions: {
      input: {
        main: "index.html",
        playcanvas: "playcanvas.html"
      },
      output: {
        codeSplitting: {
          groups: [
            { test: /node_modules\\/playcanvas\\//, name: "playcanvas-engine" },
            { test: /node_modules\\/@supabase\\//, name: "supabase-client" }
          ]
        }
      }
    }
  }
});
