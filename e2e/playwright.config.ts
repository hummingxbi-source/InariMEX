import { defineConfig } from "@playwright/test";

const enCI = Boolean(process.env.CI);

/** Corre contra el build real del Worker y la base local. Cómo usarlas: e2e/LEEME.md. */
export default defineConfig({
  testDir: ".",
  outputDir: "resultados",
  fullyParallel: true,
  workers: 3,
  forbidOnly: enCI,
  // Sin reintentos: una prueba que pasa a la segunda esconde un problema.
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: enCI ? [["list"], ["github"]] : "list",
  use: {
    // El mismo puerto que usan los enlaces de los correos en local.
    baseURL: "http://localhost:5173",
    locale: "es-MX",
    timezoneId: "America/Mexico_City",
    // Sin trazas ni video: guardarían contraseñas y cookies de sesión.
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "celular", use: { viewport: { width: 360, height: 740 }, hasTouch: true } },
    { name: "escritorio", use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command:
      "pnpm --filter @inarimex/web build && pnpm --filter @inarimex/web exec vite preview --port 5173 --strictPort",
    url: "http://localhost:5173/api/salud",
    // Con `pnpm dev` abierto avisa que el puerto está ocupado, en vez de probar otra cosa.
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
