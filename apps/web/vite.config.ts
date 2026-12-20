import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { manifiesto } from "./app/pwa/manifiesto";
import { ARCHIVOS_DE_LA_VERSION } from "./app/pwa/reglas";

export default defineConfig({
  // Las pantallas del CV usan @inarimex/esquemas en el navegador, y eso trae zod. Se pre-empaqueta
  // para que el modo desarrollo no responda 504 "Outdated Optimize Dep" y recargue la página la
  // primera vez que entras al CV. Solo afecta el modo desarrollo.
  optimizeDeps: { include: ["zod"] },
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
      injectManifest: {
        globDirectory: "build/client",
        globPatterns: ARCHIVOS_DE_LA_VERSION,
        // El mapa del domicilio (D-074) pesa y solo lo usa el registro de empresa: no se guarda en
        // la PWA de todos. Se descarga al abrir esa pantalla.
        globIgnores: ["**/maplibre-gl*"],
      },
      devOptions: { enabled: false },
    }),
  ],
});
