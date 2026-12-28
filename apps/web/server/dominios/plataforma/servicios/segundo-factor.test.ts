import { describe, expect, it, vi } from "vitest";
import { DemasiadasPeticiones, EntradaInvalida, sesionDesdeTokens } from "../../../nucleo";
import { ID_ANA, ID_BETO, tokensDe } from "../../../nucleo/pruebas/apoyo";
import type { RepositorioSegundoFactor } from "../repositorios/segundo-factor";
import { crearServicioSegundoFactor, MENSAJES_SEGUNDO_FACTOR } from "./segundo-factor";

const EXP = Math.floor(Date.now() / 1000) + 3600;

function sesionAdmin() {
  const sesion = sesionDesdeTokens(
    tokensDe({ rol: "admin", exp: EXP }),
    { recordar: true, creadaEn: EXP - 5000 },
    EXP - 3600,
  );
  if (!sesion) throw new Error("sesión de prueba inválida");
  return sesion;
}

function preparar(cambios: Partial<RepositorioSegundoFactor> = {}) {
  const repo: RepositorioSegundoFactor = {
    factor: vi.fn(async () => ({ id: "f1", verificado: true })),
    inscribir: vi.fn(async () => ({ qr: "data:image/svg+xml;utf-8,x", clave: "CLAVE" })),
    comprobar: vi.fn(async () => ({
      ok: true as const,
      tokens: tokensDe({ rol: "admin", aal: "aal2", exp: EXP }),
    })),
    apartarIntento: vi.fn(async () => true),
    anotar: vi.fn(async () => undefined),
    ...cambios,
  };
  const limitar = vi.fn(async (_clave: string) => undefined);
  const contarFallido = vi.fn(async () => undefined);
  const servicio = crearServicioSegundoFactor({ repo, limitar, contarFallido });
  return { repo, limitar, contarFallido, servicio };
}

async function camposDe(promesa: Promise<unknown>) {
  const error = await promesa.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(EntradaInvalida);
  return (error as EntradaInvalida).campos;
}

describe("paso del segundo factor", () => {
  it.each([
    [null, "activar"],
    [{ id: "f1", verificado: false }, "activar"],
    [{ id: "f1", verificado: true }, "comprobar"],
  ] as const)("con %o toca %s", async (factor, paso) => {
    expect(await preparar({ factor: async () => factor }).servicio.paso()).toBe(paso);
  });
});

describe("empezar", () => {
  it("entrega el QR si todavía no tiene app autenticadora", async () => {
    const { servicio } = preparar({ factor: async () => null });
    expect((await servicio.empezar(sesionAdmin())).clave).toBe("CLAVE");
  });

  it("no deja agregar otra app si ya hay una activa", async () => {
    const { servicio, repo } = preparar();
    expect(await camposDe(servicio.empezar(sesionAdmin()))).toEqual({
      formulario: MENSAJES_SEGUNDO_FACTOR.yaActivo,
    });
    expect(repo.inscribir).not.toHaveBeenCalled();
  });
});

describe("comprobar", () => {
  const datos = { codigo: "123456" };

  it("devuelve una sesión con segundo factor, sin recordarla ni alargar su vida", async () => {
    const { servicio, repo, limitar } = preparar();
    const antes = sesionAdmin();
    const nueva = await servicio.comprobar(antes, datos);
    expect(nueva).toMatchObject({ aal: "aal2", recordar: false, creadaEn: antes.creadaEn });
    expect(limitar).toHaveBeenCalledWith(ID_ANA);
    expect(repo.anotar).toHaveBeenCalledWith(nueva, false);
  });

  it("la primera vez anota que se activó", async () => {
    const { servicio, repo } = preparar({ factor: async () => ({ id: "f1", verificado: false }) });
    const nueva = await servicio.comprobar(sesionAdmin(), datos);
    expect(repo.anotar).toHaveBeenCalledWith(nueva, true);
  });

  it("sin intentos disponibles ni siquiera revisa el código", async () => {
    const { servicio, repo } = preparar({ apartarIntento: async () => false });
    expect(await camposDe(servicio.comprobar(sesionAdmin(), datos))).toEqual({
      formulario: MENSAJES_SEGUNDO_FACTOR.bloqueado,
    });
    expect(repo.comprobar).not.toHaveBeenCalled();
  });

  it("si no ha empezado, le pide empezar y no gasta un intento", async () => {
    const { servicio, repo } = preparar({ factor: async () => null });
    expect(await camposDe(servicio.comprobar(sesionAdmin(), datos))).toEqual({
      formulario: MENSAJES_SEGUNDO_FACTOR.sinEmpezar,
    });
    expect(repo.apartarIntento).not.toHaveBeenCalled();
  });

  it("con un código equivocado avisa en el campo", async () => {
    const { servicio, repo } = preparar({
      comprobar: async () => ({ ok: false, motivo: "codigo" }),
    });
    expect(await camposDe(servicio.comprobar(sesionAdmin(), datos))).toEqual({
      codigo: MENSAJES_SEGUNDO_FACTOR.codigo,
    });
    expect(repo.anotar).not.toHaveBeenCalled();
  });

  it("si Supabase pide esperar, responde 429", async () => {
    const { servicio } = preparar({ comprobar: async () => ({ ok: false, motivo: "limite" }) });
    await expect(servicio.comprobar(sesionAdmin(), datos)).rejects.toBeInstanceOf(
      DemasiadasPeticiones,
    );
  });

  it.each([
    ["sigue sin segundo factor", { rol: "admin", aal: "aal1" }],
    ["es de otra persona", { rol: "admin", aal: "aal2", id: ID_BETO }],
    ["ya no es administrador", { rol: "candidato", aal: "aal2" }],
  ])("no entrega la sesión si %s", async (_caso, token) => {
    const { servicio, repo } = preparar({
      comprobar: async () => ({ ok: true, tokens: tokensDe({ ...token, exp: EXP }) }),
    });
    await expect(servicio.comprobar(sesionAdmin(), datos)).rejects.toThrow();
    expect(repo.anotar).not.toHaveBeenCalled();
  });

  it("no entrega la sesión si no se pudo anotar en la bitácora", async () => {
    const { servicio } = preparar({
      anotar: async () => {
        throw new Error("sin base");
      },
    });
    await expect(servicio.comprobar(sesionAdmin(), datos)).rejects.toThrow("sin base");
  });
});

describe("intentos que fallan (D-173)", () => {
  it("cuenta el código equivocado y el bloqueado, no el bueno", async () => {
    const bien = preparar();
    await bien.servicio.comprobar(sesionAdmin(), { codigo: "123456" });
    expect(bien.contarFallido).not.toHaveBeenCalled();
    for (const cambios of [
      { comprobar: async () => ({ ok: false as const, motivo: "codigo" as const }) },
      { apartarIntento: async () => false },
    ]) {
      const mal = preparar(cambios);
      await camposDe(mal.servicio.comprobar(sesionAdmin(), { codigo: "123456" }));
      expect(mal.contarFallido).toHaveBeenCalledTimes(1);
    }
  });
});
