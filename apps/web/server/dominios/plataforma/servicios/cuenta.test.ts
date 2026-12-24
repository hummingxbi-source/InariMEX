import { describe, expect, it, vi } from "vitest";
import { DemasiadasPeticiones, EntradaInvalida } from "../../../nucleo";
import { ID_ANA, tokensDe } from "../../../nucleo/pruebas/apoyo";
import type { RepositorioCuenta } from "../repositorios/cuenta";
import { crearServicioCuenta, type DependenciasCuenta } from "./cuenta";

const EXP = Math.floor(Date.now() / 1000) + 3600;
type Entrada = Awaited<ReturnType<DependenciasCuenta["auth"]["entrarConContrasena"]>>;
type Cambio = Awaited<ReturnType<DependenciasCuenta["auth"]["cambiarContrasena"]>>;

function preparar({
  rol = "candidato",
  entrada = { ok: true, tokens: tokensDe({ rol: "candidato", exp: EXP }) },
  cambio = { ok: true, tokens: tokensDe({ rol: "candidato", exp: EXP }) },
  cambios = {},
}: {
  rol?: "candidato" | "empresa";
  entrada?: Entrada;
  cambio?: Cambio;
  cambios?: Partial<RepositorioCuenta>;
} = {}) {
  const pasos: string[] = [];
  const repo = {
    situacion: vi.fn(async () => "si" as const),
    correo: vi.fn(async () => "ana@prueba.test"),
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
  const limitar = vi.fn(async () => {});
  const servicio = crearServicioCuenta({
    sesion: { usuarioId: ID_ANA, rol, recordar: true },
    repo,
    auth: { entrarConContrasena, cambiarContrasena },
    limitar,
  });
  return { servicio, repo, pasos, entrarConContrasena, cambiarContrasena, limitar };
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
