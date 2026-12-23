import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AvisosPwa } from "./AvisosPwa";

const estado = vi.hoisted(() => ({ enLinea: true, hayVersionNueva: false }));
vi.mock("./useEnLinea", () => ({ useEnLinea: () => estado.enLinea }));
vi.mock("./useServiceWorker", () => ({
  useServiceWorker: () => ({ hayVersionNueva: estado.hayVersionNueva, actualizar: () => {} }),
}));

const html = () => renderToStaticMarkup(<AvisosPwa />);

describe("avisos de la PWA (RF-92, RF-93)", () => {
  beforeEach(() => {
    estado.enLinea = true;
    estado.hayVersionNueva = false;
  });

  it("con conexión y sin versión nueva no dice nada", () => {
    expect(html().replace(/<[^>]+>/g, "")).toBe("");
  });

  it("avisa cuando no hay conexión", () => {
    estado.enLinea = false;
    expect(html()).toContain("Sin conexión.");
  });

  it("ofrece la versión nueva y deja decir que no", () => {
    estado.hayVersionNueva = true;
    expect(html()).toContain("Hay una versión nueva");
    expect(html()).toContain("Ahora no");
  });

  it("no tapan el botón principal: van arriba y ocupan su lugar (D-099)", () => {
    estado.enLinea = false;
    estado.hayVersionNueva = true;
    expect(html()).not.toMatch(/\bfixed\b|\bbottom-/);
    const raiz = readFileSync(join(import.meta.dirname, "../root.tsx"), "utf8");
    expect(raiz.indexOf("<AvisosPwa />")).toBeLessThan(raiz.indexOf("<Outlet />"));
  });
});
