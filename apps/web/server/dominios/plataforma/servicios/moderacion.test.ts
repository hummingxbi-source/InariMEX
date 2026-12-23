import { describe, expect, it, vi } from "vitest";
import type { RepositorioModeracion, VacanteEnRevision } from "../repositorios/moderacion";
import { ResolucionRechazada } from "../repositorios/verificacion";
import { crearServicioModeracion, MENSAJES_MODERACION } from "./moderacion";

const ID = "e2000000-0000-4000-8000-000000000002";
const FECHA = "2026-12-22T10:00:00.123456+00:00";

function preparar(cambios: Partial<RepositorioModeracion> = {}) {
  const preguntas = ["¿Puedes trabajar en sábado?"];
  const repo: RepositorioModeracion = {
    vacantesEnRevision: vi.fn(async () => []),
    cambiosPendientes: vi.fn(async () => []),
    vacante: vi.fn(
      async () => ({ actualizadoEn: FECHA, titulo: "Chef", preguntas: [...preguntas] }) as never,
    ),
    cambio: vi.fn(async () => ({ creadoEn: FECHA, que: "vacante", antes: {}, ahora: {} }) as never),
    resolverVacante: vi.fn(async () => undefined),
    resolverCambio: vi.fn(async () => undefined),
    ...cambios,
  };
  return { repo, preguntas, servicio: crearServicioModeracion(repo) };
}

const decision = (version: string, resultado: "aprobada" | "rechazada" = "aprobada") => ({
  version,
  resultado,
  nota: resultado === "aprobada" ? "" : "Aclara el horario",
});
const versionDe = async (s: ReturnType<typeof preparar>["servicio"], tipo: "vacante" | "cambio") =>
  (await s.revision(tipo, ID))?.version ?? "";
const conMensaje = (formulario: string) => ({ campos: { formulario } });

describe("moderación", () => {
  it("publica la versión que se vio", async () => {
    const { repo, servicio } = preparar();
    await servicio.resolver("vacante", ID, decision(await versionDe(servicio, "vacante")));
    expect(repo.resolverVacante).toHaveBeenCalledWith(ID, FECHA, true, "");
  });

  it("no decide si cambiaron las preguntas de descarte", async () => {
    const { repo, preguntas, servicio } = preparar();
    const version = await versionDe(servicio, "vacante");
    preguntas[0] = "¿Tienes hijos?";
    await expect(servicio.resolver("vacante", ID, decision(version))).rejects.toMatchObject(
      conMensaje(MENSAJES_MODERACION.cambio),
    );
    expect(repo.resolverVacante).not.toHaveBeenCalled();
  });

  it("no decide sobre otra versión del cambio, ni si ya se resolvió", async () => {
    const { repo, servicio } = preparar();
    await expect(servicio.resolver("cambio", ID, decision("vieja"))).rejects.toMatchObject(
      conMensaje(MENSAJES_MODERACION.cambio),
    );
    const resuelto = preparar({ cambio: vi.fn(async () => null) });
    await expect(resuelto.servicio.resolver("cambio", ID, decision(FECHA))).rejects.toMatchObject(
      conMensaje(MENSAJES_MODERACION.cambio),
    );
    expect(repo.resolverCambio).not.toHaveBeenCalled();
  });

  it("manda el motivo al rechazar", async () => {
    const { repo, servicio } = preparar();
    await servicio.resolver("cambio", ID, decision(FECHA, "rechazada"));
    expect(repo.resolverCambio).toHaveBeenCalledWith(ID, false, "Aclara el horario");
  });

  it.each([
    ["empresa_no_publica", MENSAJES_MODERACION.noPublica],
    ["no_se_aplica", MENSAJES_MODERACION.noSeAplica],
    ["transicion_invalida", MENSAJES_MODERACION.cambio],
  ])("explica por qué la base no quiso: %s", async (pista, mensaje) => {
    const { servicio } = preparar({
      resolverVacante: vi.fn(async () => {
        throw new ResolucionRechazada(pista);
      }),
      vacante: vi.fn(
        async () => ({ actualizadoEn: FECHA, preguntas: [] }) as unknown as VacanteEnRevision,
      ),
    });
    const version = await versionDe(servicio, "vacante");
    await expect(servicio.resolver("vacante", ID, decision(version))).rejects.toMatchObject(
      conMensaje(mensaje),
    );
  });
});
