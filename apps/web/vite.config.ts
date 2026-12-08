import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { manifiesto } from "./app/pwa/manifiesto";
import { ARCHIVOS_DE_LA_VERSION } from "./app/pwa/reglas";

export default defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    reactRouter(),
    // PWA (RF-90 a RF-93). El registro lo hace app/pwa/useServiceWorker.ts, no el plugin.
    VitePWA({
      strategies: "injectManifest",
      srcDir: "app/pwa",
      filename: "sw.ts",
      injectRegister: false,
      registerType: "prompt",
      manifest: manifiesto,
      includeManifestIcons: false,
      // React Router deja lo del navegador en build/client, no en dist/.
      outDir: "build/client",
      injectManifest: { globDirectory: "build/client", globPatterns: ARCHIVOS_DE_LA_VERSION },
      devOptions: { enabled: false },
    }),
  ],
});
