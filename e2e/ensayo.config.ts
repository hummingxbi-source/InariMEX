import base from "./playwright.config";

/** Ensayo de tiempos (`pnpm ensayo:respuesta`). Aparte de las pruebas: no corre en el CI. */
export default {
  ...base,
  testDir: "ensayos",
  testMatch: "*.ts",
  testIgnore: "volumen.ts",
  // De una en una: se mide la app, no la computadora repartida entre varias.
  workers: 1,
  timeout: 240_000,
  reporter: "line" as const,
  projects: [{ name: "ensayo", use: { viewport: { width: 1280, height: 800 } } }],
};
