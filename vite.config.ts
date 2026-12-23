import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { deltaDevApi } from "./server/viteApi";

export default defineConfig({
  plugins: [
    deltaDevApi(),
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/icon-192.png", "icons/icon-512.png"],
      manifest: {
        name: "Delta Simple Calculator",
        short_name: "Delta Calculator",
        description: "A simple Delta Exchange futures profit and loss calculator.",
        theme_color: "#090b0d",
        background_color: "#090b0d",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{html,js,css,svg,png,woff2}"],
        navigateFallback: "/index.html",
        runtimeCaching: []
      }
    })
  ],
  build: {
    sourcemap: false
  }
});
