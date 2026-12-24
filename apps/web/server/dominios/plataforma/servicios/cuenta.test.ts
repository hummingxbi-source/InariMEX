import { describe, expect, it, vi } from "vitest";
import { DemasiadasPeticiones, EntradaInvalida } from "../../../nucleo";
import { ID_ANA, tokensDe } from "../../../nucleo/pruebas/apoyo";
import type { RepositorioCuenta } from "../repositorios/cuenta";
import { crearServicioCuenta, type DependenciasCuenta } from "./cuenta";

const EXP = Math.floor(Date.now() / 1000) + 3600;
type Entrada = Awaited<ReturnType<DependenciasCuenta["auth"]["entrarConContrasena"]>>;
type Cambio = Awaited<ReturnType<DependenciasCuenta["auth"]["cambiarContrasena"]>>;
type Pedido = Awaited<ReturnType<DependenciasCuenta["auth"]["pedirCambioDeCorreo"]>>;
type Codigo = Awaited<ReturnType<DependenciasCuenta["auth"]["confirmarCambioDeCorreo"]>>;

function preparar({
  rol = "candidato",
  entrada = { ok: true, tokens: tokensDe({ rol: "candidato", exp: EXP }) },
  cambio = { ok: true, tokens: tokensDe({ rol: "candidato", exp: EXP }) },
  pedido = { ok: true },
  codigo = { ok: true, tokens: null },
  cambios = {},
}: {
  rol?: "candidato" | "empresa";
  entrada?: Entrada;
  cambio?: Cambio;
  pedido?: Pedido;
  codigo?: Codigo;
  cambios?: Partial<RepositorioCuenta>;
} = {}) {
  const pasos: string[] = [];
  const repo = {
    situacion: vi.fn(async () => "si" as const),
    correo: vi.fn(async () => "ana@prueba.test"),
    correoPorConfirmar: vi.fn(async (): Promise<string | null> => "nueva@prueba.test"),
    correoNoLlega: vi.fn(async () => null),
    volverAEscribirme: vi.fn(async () => {}),
    misDatos: vi.fn(async () => [{ titulo: "Tu cuenta", filas: [{ Nombre: "Ana" }] }]),
    borrarFoto: vi.fn(async () => {
      pasos.push("foto");
    }),
    borrar: vi.fn(async () => {
      pasos.push("cuenta");
      return "borrada" as const;
    }),
    ...cambios,
  };
  const entrarConContrasena = vi.fn(async () => entrada);
  const cambiarContrasena = vi.fn(async () => cambio);
  const pedirCambioDeCorreo = vi.fn(async () => pedido);
  const confirmarCambioDeCorreo = vi.fn(async () => codigo);
  const cerrarSesion = vi.fn(async () => {});
  const limitar = vi.fn(async () => {});
  const servicio = crearServicioCuenta({
    sesion: { usuarioId: ID_ANA, rol, recordar: true },
    repo,
    auth: {
      cerrarSesion,
      entrarConContrasena,
      cambiarContrasena,
      pedirCambioDeCorreo,
      confirmarCambioDeCorreo,
    },
    limitar,
  });
  return {
    servicio,
    repo,
    pasos,
    entrarConContrasena,
    cambiarContrasena,
    pedirCambioDeCorreo,
    confirmarCambioDeCorreo,
    cerrarSesion,
    limitar,
  };
}

const datos = { contrasena: "una-clave", confirmo: true };

describe("cambiar la contraseña", () => {
  const nuevos = { actual: "la-de-antes", contrasena: "una-nueva-larga", confirmacion: "" };

  it("usa el correo de la cuenta y conserva el 'Recordarme'", async () => {
    const { servicio, cambiarContrasena, limitar } = preparar();
    const sesion = await servicio.cambiarContrasena(nuevos);
    expect(limitar).toHaveBeenCalledWith(`usuario:${ID_ANA}`);
    expect(cambiarContrasena).toHaveBeenCalledWith(
      "ana@prueba.test",
      "la-de-antes",
      "una-nueva-larga",
    );
    expect(sesion).toMatchObject({ usuarioId: ID_ANA, rol: "candidato", recordar: true });
  });

  it.each([
    ["credenciales" as const, "actual"],
    ["contrasena_debil" as const, "contrasena"],
    ["misma_contrasena" as const, "contrasena"],
  ])("dice en qué campo está el error (%s)", async (motivo, campo) => {
    const { servicio } = preparar({ cambio: { ok: false, motivo } });
    await expect(servicio.cambiarContrasena(nuevos)).rejects.toMatchObject({
      campos: { [campo]: expect.any(String) },
    });
  });

  it.each([
    ["limite" as const, DemasiadasPeticiones],
    ["otro" as const, Error],
  ])("no da sesión si falla (%s)", async (motivo, tipo) => {
    const { servicio } = preparar({ cambio: { ok: false, motivo } });
    await expect(servicio.cambiarContrasena(nuevos)).rejects.toBeInstanceOf(tipo);
  });

  it("con el límite pasado no llega a probar la contraseña", async () => {
    const { servicio, limitar, cambiarContrasena } = preparar();
    limitar.mockRejectedValueOnce(new DemasiadasPeticiones(60));
    await expect(servicio.cambiarContrasena(nuevos)).rejects.toBeInstanceOf(DemasiadasPeticiones);
    expect(cambiarContrasena).not.toHaveBeenCalled();
  });
});

describe("cambiar el correo", () => {
  const pedir = { correo: "nueva@prueba.test", contrasena: "una-clave" };

  it("pide los códigos con el correo de la cuenta", async () => {
    const { servicio, pedirCambioDeCorreo, limitar } = preparar();
    await servicio.pedirCambioDeCorreo(pedir);
    expect(limitar).toHaveBeenCalledWith(`usuario:${ID_ANA}`);
    expect(pedirCambioDeCorreo).toHaveBeenCalledWith(
      "ana@prueba.test",
      "una-clave",
      "nueva@prueba.test",
    );
  });

  it("no pide nada si es el mismo", async () => {
    const { servicio, pedirCambioDeCorreo } = preparar();
    await expect(
      servicio.pedirCambioDeCorreo({ ...pedir, correo: "ana@prueba.test" }),
    ).rejects.toMatchObject({ campos: { correo: expect.any(String) } });
    expect(pedirCambioDeCorreo).not.toHaveBeenCalled();
  });

  it.each([
    ["credenciales" as const, "contrasena"],
    ["ocupado" as const, "correo"],
  ])("dice en qué campo está el error (%s)", async (motivo, campo) => {
    const { servicio } = preparar({ pedido: { ok: false, motivo } });
    await expect(servicio.pedirCambioDeCorreo(pedir)).rejects.toMatchObject({
      campos: { [campo]: expect.any(String) },
    });
  });

  it.each([
    ["actual" as const, "ana@prueba.test"],
    ["nuevo" as const, "nueva@prueba.test"],
  ])("el código del buzón %s se revisa con la dirección de la cuenta", async (buzon, correo) => {
    const { servicio, confirmarCambioDeCorreo } = preparar();
    expect(await servicio.confirmarCodigoDeCorreo({ buzon, codigo: "123456" })).toBeNull();
    expect(confirmarCambioDeCorreo).toHaveBeenCalledWith(correo, "123456");
  });

  it("con el segundo código da la sesión nueva", async () => {
    const { servicio } = preparar({
      codigo: { ok: true, tokens: tokensDe({ rol: "candidato", exp: EXP }) },
    });
    expect(
      await servicio.confirmarCodigoDeCorreo({ buzon: "nuevo", codigo: "123456" }),
    ).toMatchObject({ usuarioId: ID_ANA, recordar: true });
  });

  it("si ya venció no prueba el código", async () => {
    const { servicio, confirmarCambioDeCorreo } = preparar({
      cambios: { correoPorConfirmar: async () => null },
    });
    await expect(
      servicio.confirmarCodigoDeCorreo({ buzon: "nuevo", codigo: "123456" }),
    ).rejects.toBeInstanceOf(EntradaInvalida);
    expect(confirmarCambioDeCorreo).not.toHaveBeenCalled();
  });
});

describe("descargar mis datos", () => {
  it("comprueba la contraseña, no deja otra sesión abierta y arma el archivo", async () => {
    const { servicio, entrarConContrasena, cerrarSesion } = preparar();
    expect(await servicio.descargarDatos({ contrasena: "una-clave" })).toContain("Nombre: Ana");
    expect(entrarConContrasena).toHaveBeenCalledWith("ana@prueba.test", "una-clave");
    expect(cerrarSesion).toHaveBeenCalledOnce();
  });

  it("con otra contraseña no lee nada", async () => {
    const { servicio, repo } = preparar({ entrada: { ok: false, motivo: "credenciales" } });
    await expect(servicio.descargarDatos({ contrasena: "x" })).rejects.toBeInstanceOf(
      EntradaInvalida,
    );
    expect(repo.misDatos).not.toHaveBeenCalled();
  });
});

describe("borrar la cuenta", () => {
  it("comprueba la contraseña, y borra la foto antes que la cuenta", async () => {
    const { servicio, pasos, entrarConContrasena, limitar } = preparar();
    await servicio.borrar(datos);
    expect(limitar).toHaveBeenCalledWith(`usuario:${ID_ANA}`);
    expect(entrarConContrasena).toHaveBeenCalledWith("ana@prueba.test", "una-clave");
    expect(pasos).toEqual(["foto", "cuenta"]);
  });

  it.each([
    ["credenciales" as const, EntradaInvalida],
    ["limite" as const, DemasiadasPeticiones],
    ["otro" as const, Error],
  ])("no borra nada si la contraseña no pasa (%s)", async (motivo, tipo) => {
    const { servicio, pasos } = preparar({ entrada: { ok: false, motivo } });
    await expect(servicio.borrar(datos)).rejects.toBeInstanceOf(tipo);
    expect(pasos).toEqual([]);
  });

  it("si no se pudo borrar la foto, la cuenta sigue", async () => {
    const { servicio, repo } = preparar({
      cambios: { borrarFoto: () => Promise.reject(new Error("almacén")) },
    });
    await expect(servicio.borrar(datos)).rejects.toThrow("almacén");
    expect(repo.borrar).not.toHaveBeenCalled();
  });

  it("al único dueño le pide dejar a alguien más", async () => {
    const { servicio, pasos } = preparar({
      rol: "empresa",
      cambios: { situacion: async () => "unico_dueno" },
    });
    await expect(servicio.borrar(datos)).rejects.toBeInstanceOf(EntradaInvalida);
    expect(pasos).toEqual([]);
  });

  it("una cuenta de empresa no toca fotos de candidatos", async () => {
    const { servicio, pasos } = preparar({ rol: "empresa" });
    await servicio.borrar(datos);
    expect(pasos).toEqual(["cuenta"]);
  });
});
