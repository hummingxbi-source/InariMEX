import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  // Las pantallas del CV usan @inarimex/esquemas en el navegador, y eso trae zod. Se pre-empaqueta
  // para que el modo desarrollo no responda 504 "Outdated Optimize Dep" y recargue la página la
  // primera vez que entras al CV. Solo afecta el modo desarrollo.
  optimizeDeps: { include: ["zod"] },
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" } }), tailwindcss(), reactRouter()],
});
