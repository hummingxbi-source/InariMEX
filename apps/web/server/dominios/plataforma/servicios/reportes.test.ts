import { describe, expect, it, vi } from "vitest";
import { EntradaInvalida, NoEncontrado } from "../../../nucleo";
import type { Reporte, RepositorioReportes } from "../repositorios/reportes";
import { ResolucionRechazada } from "../repositorios/verificacion";
import { crearServicioReportes, MENSAJES_REPORTES } from "./reportes";

const parte = (id: string) => ({ id, nombre: id, seguridad: "normal" as const });
const reporte = {
  id: "r1",
  tipo: "vacante",
  empresa: parte("e1"),
  sucursal: parte("s1"),
  vacante: parte("v1"),
} as Reporte;

function servicioCon(cambios: Partial<RepositorioReportes>) {
  return crearServicioReportes(cambios as RepositorioReportes);
}
const rechaza = (pista: string) => vi.fn().mockRejectedValue(new ResolucionRechazada(pista));
const datos = { motivo: "dinero", relato: "Me pidieron una cuota", ocurrio: undefined };

describe("reportar", () => {
  it.each([
    ["motivo_invalido", { motivo: MENSAJES_REPORTES.motivo }],
    ["fecha_futura", { ocurrio: MENSAJES_REPORTES.futura }],
    ["demasiados_reportes", { formulario: MENSAJES_REPORTES.tope }],
  ])("explica la regla que falló: %s", async (pista, campos) => {
    const intento = servicioCon({ reportar: rechaza(pista) }).reportar("vacante", "v1", datos);
    await expect(intento).rejects.toMatchObject({ campos });
  });

  it("lo que no le toca es como si no existiera", async () => {
    const servicio = servicioCon({
      reportar: rechaza("no_reportable"),
      opciones: vi.fn().mockResolvedValue(null),
    });
    await expect(servicio.reportar("candidato", "p1", datos)).rejects.toBeInstanceOf(NoEncontrado);
    await expect(servicio.opciones("candidato", "p1")).rejects.toBeInstanceOf(NoEncontrado);
  });

  it("tocar dos veces el botón no es un error", async () => {
    const servicio = servicioCon({ reportar: rechaza("ya_reportado") });
    await expect(servicio.reportar("vacante", "v1", datos)).resolves.toBeUndefined();
  });
});

describe("resolver", () => {
  it("si otra persona ya lo cerró, lo dice", async () => {
    const intento = servicioCon({ resolver: rechaza("transicion_invalida") }).resolver("r1", {
      resultado: "procede",
      nota: "x",
      mensaje: "",
    });
    await expect(intento).rejects.toBeInstanceOf(EntradaInvalida);
  });

  it("pausa la vacante o la sucursal del reporte, nunca otra", async () => {
    const cambiarSeguridad = vi.fn().mockResolvedValue(undefined);
    const servicio = servicioCon({ ver: vi.fn().mockResolvedValue(reporte), cambiarSeguridad });
    await servicio.pausar("r1", { que: "sucursal", estado: "pausada", nota: "Reviso algo" });
    expect(cambiarSeguridad).toHaveBeenCalledWith("sucursal", "s1", "pausada", "Reviso algo");
  });

  it("un reporte sobre un candidato no pausa nada de la empresa", async () => {
    const cambiarSeguridad = vi.fn();
    const ver = vi.fn().mockResolvedValue({ ...reporte, tipo: "candidato" });
    const intento = servicioCon({ ver, cambiarSeguridad }).pausar("r1", {
      que: "vacante",
      estado: "pausada",
      nota: "x",
    });
    await expect(intento).rejects.toBeInstanceOf(NoEncontrado);
    expect(cambiarSeguridad).not.toHaveBeenCalled();
  });
});

describe("corregir", () => {
  it("cambia el resultado con su nota y el mensaje para la empresa", async () => {
    const corregir = vi.fn();
    const datos = { resultado: "no_procede", nota: "Mandó su contrato", mensaje: "" } as const;
    await servicioCon({ corregir }).corregir("r1", datos);
    expect(corregir).toHaveBeenCalledWith("r1", false, "Mandó su contrato", "");
  });

  it("si otra persona ya lo cambió, lo dice", async () => {
    const intento = servicioCon({ corregir: rechaza("transicion_invalida") }).corregir("r1", {
      resultado: "procede",
      nota: "x",
      mensaje: "",
    });
    await expect(intento).rejects.toMatchObject({
      campos: { formulario: MENSAJES_REPORTES.corregido },
    });
  });
});

describe("lo que contesta la empresa", () => {
  it("espera en la misma lista que los reportes", async () => {
    const servicio = servicioCon({
      cola: vi.fn().mockResolvedValue([{ tipo: "reporte", id: "r1" }]),
      respuestas: vi.fn().mockResolvedValue([{ tipo: "respuesta", id: "r2" }]),
    });
    expect((await servicio.cola()).map((e) => e.id)).toEqual(["r1", "r2"]);
  });

  it("si otra persona ya la leyó, lo dice", async () => {
    const intento = servicioCon({
      revisarRespuesta: rechaza("transicion_invalida"),
    }).revisarRespuesta("r1", "a1");
    await expect(intento).rejects.toMatchObject({
      campos: { formulario: MENSAJES_REPORTES.respuesta },
    });
  });
});
