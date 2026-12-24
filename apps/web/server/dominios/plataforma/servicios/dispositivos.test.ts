import { expect, it, vi } from "vitest";
import { ID_ANA } from "../../../nucleo/pruebas/apoyo";
import { crearServicioDispositivos } from "./dispositivos";

const ID = "a0000000-0000-4000-8000-000000000001";

function preparar() {
  const repo = {
    registrar: vi.fn(async () => {}),
    abiertas: vi.fn(async () => [
      { id: ID, nombre: null, visto_en: "2026-12-23T10:00:00+00:00", actual: false },
    ]),
    cerrar: vi.fn(async () => 0),
  };
  const limitar = vi.fn(async () => {});
  const servicio = crearServicioDispositivos({ sesion: { usuarioId: ID_ANA }, repo, limitar });
  return { repo, limitar, servicio };
}

it("nombra lo que se abrió antes de registrar dispositivos", async () => {
  expect(await preparar().servicio.abiertos()).toEqual([
    { id: ID, nombre: "Otro dispositivo", visto: "2026-12-23T10:00:00+00:00", actual: false },
  ]);
});

it("cierra uno o todos los demás, y no falla si ya estaba cerrado", async () => {
  const { servicio, repo, limitar } = preparar();
  await servicio.cerrar({ id: ID });
  expect(repo.cerrar).toHaveBeenLastCalledWith(ID);
  await servicio.cerrar({ id: "todos" });
  expect(repo.cerrar).toHaveBeenLastCalledWith(null);
  expect(limitar).toHaveBeenCalledTimes(2);
});

it("con demasiados intentos no cierra nada", async () => {
  const { servicio, repo, limitar } = preparar();
  limitar.mockRejectedValue(new Error("límite"));
  await expect(servicio.cerrar({ id: "todos" })).rejects.toThrow("límite");
  expect(repo.cerrar).not.toHaveBeenCalled();
});
