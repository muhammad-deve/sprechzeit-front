import { defineConfig } from "vite";

// The Go server (port 8081) embeds the build output from ../back/web/dist.
// In development Vite proxies API, voice files and the WebSocket to it.
export default defineConfig({
  build: {
    outDir: "../back/web/dist",
    emptyOutDir: true,
    target: "es2020",
    assetsInlineLimit: 0,
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8081",
      "/voices": "http://localhost:8081",
      "/ws": { target: "ws://localhost:8081", ws: true },
    },
  },
});
