import { describe, expect, it, vi } from "vitest";
import { NoEncontrado } from "../../../nucleo";
import type { RepositorioHeadhunting, SolicitudEnLista } from "../repositorios/headhunting";
import { ResolucionRechazada } from "../repositorios/verificacion";
import { crearServicioHeadhunting, MENSAJES_HEADHUNTING } from "./headhunting";

const servicioCon = (cambios: Partial<RepositorioHeadhunting>) =>
  crearServicioHeadhunting(cambios as RepositorioHeadhunting);

const solicitud = (id: string, espera: SolicitudEnLista["espera"]) =>
  ({ id, espera, desde: espera && "2026-12-27", empresa: "E", puesto: "Chef" }) as SolicitudEnLista;

describe("headhunting en el panel", () => {
  it("a la cola solo va lo que espera a un administrador", async () => {
    const lista = vi
      .fn()
      .mockResolvedValue([
        solicitud("a", "headhunting"),
        solicitud("b", null),
        solicitud("c", "terna_contestada"),
      ]);
    const cola = await servicioCon({ lista }).cola();
    expect(cola.map((s) => [s.id, s.tipo])).toEqual([
      ["a", "headhunting"],
      ["c", "terna_contestada"],
    ]);
  });

  it.each(["transicion_invalida", "terna_vacia"])("explica la regla que falló: %s", async (p) => {
    const mover = vi.fn().mockRejectedValue(new ResolucionRechazada(p));
    const intento = servicioCon({ mover }).mover("a", {
      de: "recibida",
      a: "en_busqueda",
      nota: "",
      mensaje: "",
    });
    await expect(intento).rejects.toMatchObject({
      campos: { formulario: MENSAJES_HEADHUNTING[p] },
    });
  });

  it("no anota en una solicitud que no existe", async () => {
    const anotar = vi.fn();
    const servicio = servicioCon({ ver: vi.fn().mockResolvedValue(null), anotar });
    await expect(servicio.anotar("a", "Hola")).rejects.toBeInstanceOf(NoEncontrado);
    expect(anotar).not.toHaveBeenCalled();
  });
});
