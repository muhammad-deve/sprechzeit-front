import { defineConfig } from "vite";

// The frontend dev server runs on :8081 and proxies the API, voice files and
// the WebSocket to the Go backend on :8080 (override with BACKEND_URL).
// `npm run build` writes into ../back/web/dist, which the Go binary embeds.
// (Node globals are not in this project's types, which target the browser.)
declare const process: { env: Record<string, string | undefined> };
const backend = process.env.BACKEND_URL || "http://localhost:8080";

export default defineConfig({
  build: {
    outDir: "../back/web/dist",
    emptyOutDir: true,
    target: "es2020",
    assetsInlineLimit: 0,
  },
  server: {
    port: 8081,
    strictPort: true,
    // GoPort tunnel (`make tunnel`) serves this dev server on *.goport.uz.
    allowedHosts: [".goport.uz"],
    proxy: {
      "/api": backend,
      "/voices": backend,
      "/ws": { target: backend.replace(/^http/, "ws"), ws: true },
    },
  },
});
