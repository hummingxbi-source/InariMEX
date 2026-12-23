import { defineConfig } from "vitest/config";

// Config propia para que Vitest no cargue los plugins de React Router y Cloudflare.
export default defineConfig({
  test: {
    include: ["{app,server,workers}/**/*.test.{ts,tsx}"],
    environment: "node",
  },
});
