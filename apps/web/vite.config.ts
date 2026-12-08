import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  // zod llega al navegador por el borrador del CV (camposValidos). Se pre-empaqueta para que
  // el servidor de desarrollo no responda 504 "Outdated Optimize Dep" la primera vez.
  optimizeDeps: { include: ["zod"] },
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" } }), tailwindcss(), reactRouter()],
});
