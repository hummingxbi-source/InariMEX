import { describe, expect, it, vi } from "vitest";
import { NoEncontrado } from "../../../nucleo";
import type { Cuenta, RepositorioCuentas } from "../repositorios/cuentas";
import { ResolucionRechazada } from "../repositorios/verificacion";
import { crearServicioCuentas, MENSAJES_CUENTAS } from "./cuentas";

const ID = "e2000000-0000-4000-8000-000000000002";

function preparar(cuenta: Partial<Cuenta> | null = {}, cambios: Partial<RepositorioCuentas> = {}) {
  const pasos: string[] = [];
  const repo: RepositorioCuentas = {
    buscar: vi.fn(async () => []),
    ver: vi.fn(
      async () => cuenta && ({ id: ID, rol: "candidato", unicoDueno: false, ...cuenta } as Cuenta),
    ),
    historial: vi.fn(async () => []),
    cambiarEstado: vi.fn(async () => undefined),
    borrarFoto: vi.fn(async () => {
      pasos.push("foto");
    }),
    borrar: vi.fn(async () => {
      pasos.push("cuenta");
    }),
    ...cambios,
  };
  return { repo, pasos, servicio: crearServicioCuentas(repo) };
}
const conMensaje = (formulario: string) => ({ campos: { formulario } });
const rechaza = (pista: string) =>
  vi.fn(async () => {
    throw new ResolucionRechazada(pista);
  });

describe("administrar cuentas", () => {
  it("borra primero la foto y después la cuenta", async () => {
    const { pasos, repo, servicio } = preparar();
    await servicio.borrar(ID, "Cuenta falsa");
    expect(pasos).toEqual(["foto", "cuenta"]);
    expect(repo.borrar).toHaveBeenCalledWith(ID, "Cuenta falsa");
  });

  it("si la foto no se pudo borrar, la cuenta sigue", async () => {
    const { repo, servicio } = preparar(
      {},
      { borrarFoto: vi.fn(async () => Promise.reject(new Error("red"))) },
    );
    await expect(servicio.borrar(ID, "x")).rejects.toThrow("red");
    expect(repo.borrar).not.toHaveBeenCalled();
  });

  it("la única persona dueña no se borra, tampoco si lo es justo en ese momento", async () => {
    const antes = preparar({ rol: "empresa", unicoDueno: true });
    await expect(antes.servicio.borrar(ID, "x")).rejects.toMatchObject(
      conMensaje(MENSAJES_CUENTAS.unicoDueno),
    );
    expect(antes.pasos).toEqual([]);
    const durante = preparar({ rol: "empresa" }, { borrar: rechaza("ultimo_dueno") });
    await expect(durante.servicio.borrar(ID, "x")).rejects.toMatchObject(
      conMensaje(MENSAJES_CUENTAS.unicoDueno),
    );
  });

  it("avisa si alguien más ya la cambió", async () => {
    const { servicio } = preparar({}, { cambiarEstado: rechaza("transicion_invalida") });
    await expect(
      servicio.cambiarEstado(ID, { estado: "suspendido", nota: "x" }),
    ).rejects.toMatchObject(conMensaje(MENSAJES_CUENTAS.cambio));
  });

  it("una cuenta que no existe, o de administrador, es 404", async () => {
    const { servicio } = preparar(null);
    await expect(servicio.ver(ID)).rejects.toBeInstanceOf(NoEncontrado);
    await expect(servicio.borrar(ID, "x")).rejects.toBeInstanceOf(NoEncontrado);
  });
});
