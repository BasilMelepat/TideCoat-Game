import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import pkg from "./package.json" with { type: "json" };

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(`${pkg.version} (${pkg.build})`) },
  server: { proxy: { "/api": "http://localhost:3001" }, fs: { allow: [".."] } },
  build: { chunkSizeWarningLimit: 1600 },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,ico}"],
        maximumFileSizeToCacheInBytes: 3_000_000,
        navigateFallbackDenylist: [/^\/api/],
      },
      manifest: {
        name: "Tidecoat",
        short_name: "Tidecoat",
        display: "fullscreen",
        orientation: "landscape",
        background_color: "#16223f",
        theme_color: "#16223f",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
        ],
      },
    }),
  ],
});
