import { afterEach, describe, expect, it, vi } from "vitest";

// Qué forma de instalar le toca a cada dispositivo (RF-91).
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36";
const ESCRITORIO =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";

async function preparar(userAgent: string, standalone = false) {
  vi.resetModules();
  const oyentes: Record<string, (e: Event) => void> = {};
  vi.stubGlobal("window", {
    addEventListener: (tipo: string, f: (e: Event) => void) => {
      oyentes[tipo] = f;
    },
    matchMedia: () => ({ matches: standalone }),
    localStorage: { getItem: () => null, setItem: () => {} },
  });
  vi.stubGlobal("navigator", { userAgent, platform: "", maxTouchPoints: 0 });
  const modulo = await import("./instalar");
  return { modulo, oyentes };
}

afterEach(() => vi.unstubAllGlobals());

describe("formaDeInstalar", () => {
  it("iPhone: pasos de Safari", async () => {
    const { modulo } = await preparar(IPHONE);
    expect(modulo.formaDeInstalar()).toBe("iphone");
  });

  it("Android sin aviso de Chrome: pasos del menú", async () => {
    const { modulo } = await preparar(ANDROID);
    expect(modulo.formaDeInstalar()).toBe("android");
  });

  it("Android con el aviso de Chrome: botón propio", async () => {
    const { modulo, oyentes } = await preparar(ANDROID);
    oyentes.beforeinstallprompt?.({ preventDefault: () => {} } as unknown as Event);
    expect(modulo.formaDeInstalar()).toBe("boton");
  });

  it("escritorio sin aviso: no se ofrece", async () => {
    const { modulo } = await preparar(ESCRITORIO);
    expect(modulo.formaDeInstalar()).toBe("ninguna");
  });

  it("ya instalada: no se ofrece", async () => {
    const { modulo } = await preparar(ANDROID, true);
    expect(modulo.formaDeInstalar()).toBe("instalada");
  });
});

describe("iPhone: ya la agregó a su pantalla de inicio", () => {
  it("se recuerda en este navegador", async () => {
    vi.resetModules();
    const guardado: Record<string, string> = {};
    vi.stubGlobal("window", {
      addEventListener: () => {},
      localStorage: {
        getItem: (k: string) => guardado[k] ?? null,
        setItem: (k: string, v: string) => {
          guardado[k] = v;
        },
      },
    });
    const m = await import("./instalar");
    expect(m.yaAgregada()).toBe(false);
    m.marcarAgregada();
    expect(m.yaAgregada()).toBe(true);
    vi.unstubAllGlobals();
  });
});
