import { describe, expect, it, vi } from "vitest";
import { DemasiadasPeticiones, EntradaInvalida } from "../../../nucleo";
import { ID_ANA, tokensDe } from "../../../nucleo/pruebas/apoyo";
import type { RepositorioAuth } from "../repositorios/auth";
import {
  crearServicioAcceso,
  destinoTrasEntrar,
  MENSAJES_ACCESO,
  VERSIONES_LEGALES,
} from "./acceso";

const EXP = Math.floor(Date.now() / 1000) + 3600;

function preparar(cambios: Partial<RepositorioAuth> = {}, humano = true, codigo = {}) {
  const auth: RepositorioAuth = {
    entrarConContrasena: vi.fn(async () => ({
      ok: true as const,
      tokens: tokensDe({ rol: "candidato", exp: EXP }),
    })),
    pedirRecuperacion: vi.fn(async () => undefined),
    restablecerContrasena: vi.fn(async () => ({
      ok: true as const,
      tokens: tokensDe({ rol: "empresa", exp: EXP }),
    })),
    cambiarContrasena: vi.fn(async () => ({ ok: false as const, motivo: "otro" as const })),
    pedirCambioDeCorreo: vi.fn(async () => ({ ok: true as const })),
    confirmarCambioDeCorreo: vi.fn(async () => ({ ok: true as const, tokens: null })),
    registrarCuenta: vi.fn(async () => ({ ok: true as const })),
    confirmarCorreo: vi.fn(async () => ({
      ok: true as const,
      tokens: tokensDe({ rol: "empresa", exp: EXP }),
    })),
    confirmarConCodigo: vi.fn(async () => ({
      ok: true as const,
      tokens: tokensDe({ rol: "candidato", exp: EXP }),
    })),
    pedirCodigo: vi.fn(async () => undefined),
    reenviarConfirmacion: vi.fn(async () => ({ ok: true })),
    cerrarSesion: vi.fn(async () => undefined),
    ...cambios,
  };
  const limitar = vi.fn(async (_clave: string) => undefined);
  const codigos = {
    contar: vi.fn(async () => true),
    faltaConfirmar: vi.fn(async () => false),
    ...codigo,
  };
  const contarFallido = vi.fn(async (_tipo: string) => undefined);
  const servicio = crearServicioAcceso({
    contarFallido,
    auth,
    limitar,
    codigos,
    verificarHumano: async () => humano,
    urlBase: "https://app.inarimex.test",
  });
  return { auth, limitar, codigos, contarFallido, servicio };
}

const entrada = {
  correo: "ana@correo.test",
  contrasena: "una-clave",
  recordar: true,
  tokenHumano: "t",
};

async function mensajeDe(promesa: Promise<unknown>) {
  try {
    await promesa;
  } catch (error) {
    if (error instanceof EntradaInvalida) return error.campos;
    throw error;
  }
  throw new Error("se esperaba un error");
}

describe("entrar", () => {
  it("devuelve la sesión con el rol de la cuenta", async () => {
    const { servicio } = preparar();
    const sesion = await servicio.entrar(entrada, "1.2.3.4");
    expect(sesion).toMatchObject({ usuarioId: ID_ANA, rol: "candidato", recordar: true });
  });

  it("limita por IP y por correo sin guardar el correo en la clave", async () => {
    const { servicio, limitar } = preparar();
    await servicio.entrar(entrada, "1.2.3.4");
    const claves = limitar.mock.calls.map(([clave]) => clave);
    expect(claves[0]).toBe("ip:1.2.3.4");
    expect(claves[1]).toMatch(/^correo:[0-9a-f]{64}$/);
    expect(claves.join()).not.toContain("ana@correo.test");
  });

  it("sin verificación de persona no llega a Supabase", async () => {
    const { servicio, auth } = preparar({}, false);
    expect(await mensajeDe(servicio.entrar(entrada, null))).toEqual({
      formulario: MENSAJES_ACCESO.humano,
    });
    expect(auth.entrarConContrasena).not.toHaveBeenCalled();
  });

  it("si se pasó del límite, no llega a Supabase", async () => {
    const { servicio, auth, limitar } = preparar();
    limitar.mockRejectedValueOnce(new DemasiadasPeticiones(60));
    await expect(servicio.entrar(entrada, null)).rejects.toBeInstanceOf(DemasiadasPeticiones);
    expect(auth.entrarConContrasena).not.toHaveBeenCalled();
  });

  it("con contraseña equivocada da un mensaje que no revela si el correo existe", async () => {
    const { servicio } = preparar({
      entrarConContrasena: async () => ({ ok: false, motivo: "credenciales" }),
    });
    expect(await mensajeDe(servicio.entrar(entrada, null))).toEqual({
      formulario: MENSAJES_ACCESO.credenciales,
    });
  });

  it("una cuenta sin rol se trata igual que una contraseña equivocada", async () => {
    const { servicio } = preparar({
      entrarConContrasena: async () => ({ ok: true, tokens: tokensDe({ exp: EXP }) }),
    });
    expect(await mensajeDe(servicio.entrar(entrada, null))).toEqual({
      formulario: MENSAJES_ACCESO.credenciales,
    });
  });

  it("si Supabase limita, responde 429", async () => {
    const { servicio } = preparar({
      entrarConContrasena: async () => ({ ok: false, motivo: "limite" }),
    });
    await expect(servicio.entrar(entrada, null)).rejects.toBeInstanceOf(DemasiadasPeticiones);
  });
});

describe("pedirRecuperacion", () => {
  it("manda el enlace de regreso a /restablecer", async () => {
    const { servicio, auth } = preparar();
    await servicio.pedirRecuperacion({ correo: "ana@correo.test", tokenHumano: "t" }, null);
    expect(auth.pedirRecuperacion).toHaveBeenCalledWith(
      "ana@correo.test",
      "https://app.inarimex.test/restablecer",
    );
  });
});

describe("restablecer", () => {
  const datos = {
    tokenHash: "hash-de-prueba",
    contrasena: "nueva-clave-1",
    confirmacion: "nueva-clave-1",
  };

  it("deja la sesión abierta con la cuenta del enlace", async () => {
    const { servicio } = preparar();
    expect((await servicio.restablecer(datos, null)).rol).toBe("empresa");
  });

  it("con enlace usado o vencido pide uno nuevo", async () => {
    const { servicio } = preparar({
      restablecerContrasena: async () => ({ ok: false, motivo: "enlace_invalido" }),
    });
    expect(await mensajeDe(servicio.restablecer(datos, null))).toEqual({
      formulario: MENSAJES_ACCESO.enlaceInvalido,
    });
  });

  it("marca el campo de contraseña si es débil", async () => {
    const { servicio } = preparar({
      restablecerContrasena: async () => ({ ok: false, motivo: "contrasena_debil" }),
    });
    expect(await mensajeDe(servicio.restablecer(datos, null))).toEqual({
      contrasena: MENSAJES_ACCESO.contrasenaDebil,
    });
  });
});

describe("destinoTrasEntrar", () => {
  it("manda a cada rol a su inicio", () => {
    expect(destinoTrasEntrar("candidato")).toBe("/candidato");
    expect(destinoTrasEntrar("empresa")).toBe("/empresa");
    expect(destinoTrasEntrar("admin")).toBe("/admin");
  });

  it("respeta una ruta interna", () => {
    expect(destinoTrasEntrar("candidato", "/candidato/cv?paso=2")).toBe("/candidato/cv?paso=2");
  });

  it("ignora destinos externos o raros", () => {
    for (const malo of [
      "https://malo.example",
      "//malo.example",
      "/\\malo.example",
      "javascript:x",
      "/a\nb",
    ]) {
      expect(destinoTrasEntrar("empresa", malo)).toBe("/empresa");
    }
  });
});

describe("registrar", () => {
  const registro = {
    rol: "empresa" as const,
    nombre: "Beto Prueba",
    correo: "beto@correo.test",
    contrasena: "una-clave-larga",
    aceptaLegales: true,
    mayorDeEdad: true,
    tokenHumano: "t",
  };

  it("crea la cuenta con su rol, nombre, consentimientos y enlace a /confirmar", async () => {
    const { servicio, auth } = preparar();
    await servicio.registrar(registro, "1.2.3.4");
    expect(auth.registrarCuenta).toHaveBeenCalledWith({
      correo: "beto@correo.test",
      contrasena: "una-clave-larga",
      rol: "empresa",
      nombre: "Beto Prueba",
      consentimientos: VERSIONES_LEGALES,
      urlDeRegreso: "https://app.inarimex.test/confirmar",
    });
  });

  it("limita por IP y por huella del correo", async () => {
    const { servicio, limitar } = preparar();
    await servicio.registrar(registro, "1.2.3.4");
    const claves = limitar.mock.calls.map(([clave]) => clave);
    expect(claves[0]).toBe("ip:1.2.3.4");
    expect(claves[1]).toMatch(/^correo:[0-9a-f]{64}$/);
  });

  it("no crea nada si no pasa la verificación de persona", async () => {
    const { servicio, auth } = preparar({}, false);
    expect(await mensajeDe(servicio.registrar(registro, null))).toEqual({
      formulario: MENSAJES_ACCESO.humano,
    });
    expect(auth.registrarCuenta).not.toHaveBeenCalled();
  });

  it("avisa en el campo si la contraseña es débil o filtrada", async () => {
    const { servicio } = preparar({
      registrarCuenta: async () => ({ ok: false, motivo: "contrasena_debil" }),
    });
    expect(await mensajeDe(servicio.registrar(registro, null))).toEqual({
      contrasena: MENSAJES_ACCESO.contrasenaDebil,
    });
  });

  it("pide esperar si Supabase limita los correos", async () => {
    const { servicio } = preparar({
      registrarCuenta: async () => ({ ok: false, motivo: "limite" }),
    });
    expect(await mensajeDe(servicio.registrar(registro, null))).toEqual({
      formulario: MENSAJES_ACCESO.muchosRegistros,
    });
  });
});

describe("confirmar", () => {
  it("abre la sesión con el rol de la cuenta nueva", async () => {
    const { servicio } = preparar();
    const sesion = await servicio.confirmar({ tokenHash: "token-de-prueba" }, null);
    expect(sesion).toMatchObject({ rol: "empresa", recordar: false });
  });

  it("rechaza un enlace usado o vencido", async () => {
    const { servicio } = preparar({
      confirmarCorreo: async () => ({ ok: false, motivo: "enlace_invalido" }),
    });
    expect(await mensajeDe(servicio.confirmar({ tokenHash: "token-de-prueba" }, null))).toEqual({
      formulario: MENSAJES_ACCESO.confirmacionInvalida,
    });
  });

  it("no abre sesión a una cuenta sin rol", async () => {
    const { servicio } = preparar({
      confirmarCorreo: async () => ({ ok: true, tokens: tokensDe({ exp: EXP }) }),
    });
    expect(await mensajeDe(servicio.confirmar({ tokenHash: "token-de-prueba" }, null))).toEqual({
      formulario: MENSAJES_ACCESO.confirmacionInvalida,
    });
  });
});

describe("confirmar con código", () => {
  it("abre la sesión recordada y limita por IP y por correo", async () => {
    const { servicio, limitar, auth } = preparar();
    const sesion = await servicio.confirmarConCodigo(
      { correo: "ana@correo.test", codigo: "123456" },
      "1.2.3.4",
    );
    expect(sesion).toMatchObject({ rol: "candidato", recordar: true });
    expect(auth.confirmarConCodigo).toHaveBeenCalledWith("ana@correo.test", "123456");
    expect(limitar).toHaveBeenCalledTimes(2);
  });

  it("un código equivocado se marca en el campo del código", async () => {
    const { servicio } = preparar({
      confirmarConCodigo: async () => ({ ok: false, motivo: "enlace_invalido" }),
    });
    expect(
      await mensajeDe(servicio.confirmarConCodigo({ correo: "a@b.test", codigo: "000000" }, null)),
    ).toEqual({ codigo: MENSAJES_ACCESO.codigoInvalido });
  });
});

describe("entrar con un código", () => {
  const pedido = { correo: "ana@correo.test", recordar: true, tokenHumano: "t" };
  const codigo = { correo: "ana@correo.test", codigo: "123456", recordar: false };

  it("manda el código y con él abre la sesión, recordada o no", async () => {
    const { servicio, auth, codigos } = preparar();
    await servicio.pedirCodigo(pedido, null);
    expect(auth.pedirCodigo).toHaveBeenCalledWith("ana@correo.test");
    expect(await servicio.entrarConCodigo(codigo, null)).toMatchObject({ recordar: false });
    expect(codigos.contar.mock.calls).toEqual([
      ["ana@correo.test", "envio"],
      ["ana@correo.test", "intento"],
    ]);
  });

  it("a quien no ha confirmado su correo le manda otra vez la confirmación", async () => {
    const { servicio, auth } = preparar({}, true, { faltaConfirmar: async () => true });
    await servicio.pedirCodigo(pedido, null);
    expect(auth.pedirCodigo).not.toHaveBeenCalled();
    expect(auth.reenviarConfirmacion).toHaveBeenCalledOnce();
  });

  it("no manda nada si no es una persona", async () => {
    const { servicio, auth } = preparar({}, false);
    expect(await mensajeDe(servicio.pedirCodigo(pedido, null))).toHaveProperty("formulario");
    expect(auth.pedirCodigo).not.toHaveBeenCalled();
  });

  it("después de varios intentos ya no prueba códigos, tampoco los del registro", async () => {
    const { servicio, auth } = preparar({}, true, { contar: async () => false });
    const aviso = { codigo: MENSAJES_ACCESO.muchosCodigos };
    expect(await mensajeDe(servicio.entrarConCodigo(codigo, null))).toEqual(aviso);
    expect(await mensajeDe(servicio.confirmarConCodigo(codigo, null))).toEqual(aviso);
    expect(auth.confirmarConCodigo).not.toHaveBeenCalled();
    expect(await mensajeDe(servicio.pedirCodigo(pedido, null))).toHaveProperty("formulario");
    expect(auth.pedirCodigo).not.toHaveBeenCalled();
  });
});

describe("reenviar confirmación", () => {
  it("avisa si ya se mandaron muchos correos", async () => {
    const { servicio } = preparar({
      reenviarConfirmacion: async () => ({ ok: false, limite: true }),
    });
    expect(await mensajeDe(servicio.reenviarConfirmacion({ correo: "a@b.test" }, null))).toEqual({
      formulario: MENSAJES_ACCESO.muchosRegistros,
    });
  });

  it("responde igual aunque Supabase falle por otra cosa", async () => {
    const { servicio } = preparar({ reenviarConfirmacion: async () => ({ ok: false }) });
    await expect(
      servicio.reenviarConfirmacion({ correo: "a@b.test" }, null),
    ).resolves.toBeUndefined();
  });
});

describe("registrar con lo que buscó antes", () => {
  it("manda sector, puesto y municipio a la cuenta nueva", async () => {
    const { servicio, auth } = preparar();
    await servicio.registrar(
      {
        rol: "candidato",
        nombre: "Ana",
        correo: "ana@correo.test",
        contrasena: "una-clave-larga",
        aceptaLegales: true,
        mayorDeEdad: true,
        tokenHumano: "t",
        busquedaSector: "salud",
        busquedaPuesto: "Enfermera",
        busquedaMunicipio: "Metepec",
      },
      null,
    );
    expect(auth.registrarCuenta).toHaveBeenCalledWith(
      expect.objectContaining({
        busqueda: { sector: "salud", puesto: "Enfermera", municipio: "Metepec" },
      }),
    );
  });
});

describe("intentos que fallan (D-173)", () => {
  const codigo = { correo: "ana@correo.test", codigo: "123456" };
  const fallaDe = (motivo: "credenciales" | "correo_sin_confirmar") => ({
    entrarConContrasena: async () => ({ ok: false as const, motivo }),
  });

  it("cuenta la contraseña equivocada, sin decir de quién", async () => {
    const { servicio, contarFallido } = preparar(fallaDe("credenciales"));
    await mensajeDe(servicio.entrar(entrada, null));
    expect(contarFallido.mock.calls).toEqual([["contrasena"]]);
  });

  it("cuenta el código equivocado y el que ya no se deja probar", async () => {
    const malo = preparar({
      confirmarConCodigo: async () => ({ ok: false as const, motivo: "enlace_invalido" as const }),
    });
    await mensajeDe(malo.servicio.confirmarConCodigo(codigo, null));
    expect(malo.contarFallido.mock.calls).toEqual([["codigo"]]);
    const muchos = preparar({}, true, { contar: async () => false });
    await mensajeDe(muchos.servicio.confirmarConCodigo(codigo, null));
    expect(muchos.contarFallido.mock.calls).toEqual([["codigo"]]);
  });

  it("no cuenta a quien entra ni a quien solo le falta confirmar su correo", async () => {
    const bien = preparar();
    await bien.servicio.entrar(entrada, null);
    await bien.servicio.confirmarConCodigo(codigo, null);
    expect(bien.contarFallido).not.toHaveBeenCalled();
    const sinConfirmar = preparar(fallaDe("correo_sin_confirmar"));
    await mensajeDe(sinConfirmar.servicio.entrar(entrada, null));
    expect(sinConfirmar.contarFallido).not.toHaveBeenCalled();
  });
});
