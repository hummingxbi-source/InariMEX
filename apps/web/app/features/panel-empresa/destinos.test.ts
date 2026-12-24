import { describe, expect, it } from "vitest";
import { destinoActual, destinosDe, repartirParaCelular } from "./destinos";

describe("menú del panel de empresa (D-076)", () => {
  it("cada rol ve solo lo que puede usar", () => {
    const claves = (rol: Parameters<typeof destinosDe>[0]) => destinosDe(rol).map((d) => d.clave);
    expect(claves("dueno")).toEqual([
      "inicio",
      "vacantes",
      "talento",
      "headhunting",
      "seguridad",
      "comparativo",
      "cv-abiertos",
      "sucursales",
      "equipo",
      "perfil",
      "verificacion",
      "plan",
      "pagos",
      "mis-datos",
    ]);
    expect(claves("encargado")).toEqual([
      "inicio",
      "vacantes",
      "talento",
      "headhunting",
      "seguridad",
      "sucursales",
      "equipo",
      "mis-datos",
    ]);
    expect(claves("reclutador")).toEqual(["inicio", "vacantes", "talento", "mis-datos"]);
  });

  it("en celular caben 4 en la barra y lo demás va en Más", () => {
    const { barra, mas } = repartirParaCelular(destinosDe("dueno"));
    expect(barra.map((d) => d.clave)).toEqual(["inicio", "vacantes", "talento", "headhunting"]);
    expect(mas.map((d) => d.clave)).toEqual([
      "seguridad",
      "comparativo",
      "cv-abiertos",
      "sucursales",
      "equipo",
      "perfil",
      "verificacion",
      "plan",
      "pagos",
      "mis-datos",
    ]);
    expect(repartirParaCelular(destinosDe("reclutador")).mas.map((d) => d.clave)).toEqual([
      "mis-datos",
    ]);
  });

  it("marca el destino de la ruta, también en pantallas de adentro", () => {
    const d = destinosDe("dueno");
    expect(destinoActual(d, "/empresa")).toBe("inicio");
    expect(destinoActual(d, "/empresa/vacantes/123/postulantes")).toBe("vacantes");
    expect(destinoActual(d, "/empresa/sucursales/nueva")).toBe("sucursales");
    expect(destinoActual(d, "/empresa/equipo/invitar")).toBe("equipo");
    expect(destinoActual(d, "/empresa/otra-cosa")).toBeNull();
  });
});
