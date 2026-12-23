import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { manifiesto, PAGINA_SIN_CONEXION } from "./manifiesto";
import { ARCHIVOS_DE_LA_VERSION, esNavegacion } from "./reglas";

const publico = join(import.meta.dirname, "../../public");

describe("manifiesto (RF-90)", () => {
  it("cumple lo que pide el navegador para instalar", () => {
    expect(manifiesto.name).toBe("InariMex");
    expect(manifiesto.display).toBe("standalone");
    expect(manifiesto.start_url).toBe("/");
    expect(manifiesto.theme_color).toBe("#1C3561");
    const tamanos = manifiesto.icons.filter((i) => i.type === "image/png").map((i) => i.sizes);
    expect(tamanos).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(manifiesto.icons.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("cada ícono existe en public/ con el tamaño que dice", () => {
    const deAccesos = manifiesto.shortcuts.flatMap((a) => a.icons);
    for (const icono of [...manifiesto.icons, ...deAccesos]) {
      const ruta = join(publico, icono.src);
      expect(existsSync(ruta), icono.src).toBe(true);
      if (icono.type !== "image/png") continue;
      // Ancho y alto vienen en el encabezado IHDR del PNG (bytes 16 a 23).
      const png = readFileSync(ruta);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icono.src).toBe(icono.sizes);
    }
  });

  it("los accesos directos llevan a rutas que existen y piden sesión (D-100)", () => {
    const rutas = readFileSync(join(import.meta.dirname, "../routes.ts"), "utf8");
    // Android enseña solo tres: primero los que pide RF-90.
    expect(manifiesto.shortcuts.map((a) => a.name)).toEqual([
      "Vacantes para ti",
      "Mis postulaciones",
      "Publicar vacante",
      "Mi CV",
    ]);
    for (const { url } of manifiesto.shortcuts) {
      const [, rol, ...resto] = url.split("/");
      expect(["candidato", "empresa"], url).toContain(rol);
      const archivo = rutas.match(
        new RegExp(`route\\("${resto.join("/")}", "(routes/${rol}/[^"]+)"`),
      )?.[1];
      expect(archivo, url).toBeDefined();
      const pantalla = readFileSync(join(import.meta.dirname, "..", archivo ?? ""), "utf8");
      expect(pantalla, url).toMatch(/entrarComo(Candidato|Empresa)\(request/);
    }
  });

  it("la página sin conexión existe y no lleva scripts", () => {
    const html = readFileSync(join(publico, PAGINA_SIN_CONEXION), "utf8");
    expect(html).toContain("Sin conexión");
    expect(html).not.toMatch(/<script/i);
  });
});

describe("service worker: qué guarda", () => {
  const origen = "https://app.inarimex.com";

  it("nunca guarda pantallas ni respuestas de datos", () => {
    for (const patron of ARCHIVOS_DE_LA_VERSION) {
      expect(patron).not.toMatch(/^\*\*|\.html\}?$|json/);
    }
    expect(ARCHIVOS_DE_LA_VERSION.filter((p) => p.includes("html"))).toEqual([
      "sin-conexion.{html,css}",
    ]);
  });

  it("atiende solo navegaciones GET del mismo origen", () => {
    expect(
      esNavegacion({ mode: "navigate", method: "GET", url: `${origen}/candidato` }, origen),
    ).toBe(true);
    expect(
      esNavegacion({ mode: "navigate", method: "POST", url: `${origen}/entrar` }, origen),
    ).toBe(false);
    expect(esNavegacion({ mode: "cors", method: "GET", url: `${origen}/api/salud` }, origen)).toBe(
      false,
    );
    expect(
      esNavegacion({ mode: "navigate", method: "GET", url: "https://otro.com/" }, origen),
    ).toBe(false);
  });
});
