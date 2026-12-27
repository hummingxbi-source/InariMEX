import { describe, expect, it, vi } from "vitest";
import { subirVideo } from "./subirVideo";

const UID = "a".repeat(32);
const VACANTE = "0b9d8c7e-1a2b-4c3d-8e9f-a0b1c2d3e4f5";
const sube = { tipo: "sube", uid: UID, url: "https://upload.prueba.test/1" };
const video = new Blob(["x"], { type: "video/webm" });

/** `pasos`: lo que contesta el servidor en cada pregunta, en orden. */
function preparar(pasos: (object | number | Error)[], subidas: (number | Error)[] = [200]) {
  const pedir = vi.fn(async (_url: unknown, _opciones?: RequestInit) => {
    const paso = pasos.shift();
    if (paso instanceof Error) throw paso;
    if (typeof paso === "number") return new Response("", { status: paso });
    const error = paso && "error" in paso;
    return Response.json(paso, { status: error ? 429 : 200 });
  });
  const mandar = vi.fn(async () => {
    const s = subidas.shift() ?? 200;
    if (s instanceof Error) throw s;
    return s;
  });
  const esperar = vi.fn(async () => {});
  const correr = (de: Blob = video) =>
    subirVideo({ vacanteId: VACANTE, video: de, pedir: pedir as typeof fetch, mandar, esperar });
  return { pedir, mandar, esperar, correr };
}

describe("subirVideo", () => {
  it("pide a dónde, manda el archivo y confirma que llegó", async () => {
    const { pedir, mandar, correr } = preparar([sube, { tipo: "listo" }]);
    expect(await correr()).toEqual({ ok: true });
    expect(pedir.mock.calls.map(([, o]) => String(o?.body))).toEqual([
      `paso=pedir&vacanteId=${VACANTE}`,
      `paso=confirmar&uid=${UID}`,
    ]);
    expect(mandar).toHaveBeenCalledOnce();
  });

  it("si se corta la red pero el archivo llegó, no lo repite", async () => {
    const { mandar, correr } = preparar([sube, { tipo: "listo" }], [new Error("red")]);
    expect(await correr()).toEqual({ ok: true });
    expect(mandar).toHaveBeenCalledOnce();
  });

  it("si no llegó, lo intenta de nuevo con otra dirección", async () => {
    const { mandar, esperar, correr } = preparar(
      [sube, { tipo: "falta" }, new Error("red"), sube, { tipo: "listo" }],
      [new Error("red"), 200],
    );
    expect(await correr()).toEqual({ ok: true });
    expect(mandar).toHaveBeenCalledTimes(2);
    expect(esperar.mock.calls).toEqual([[1000], [4000]]);
  });

  it("después de tres intentos se rinde y lo dice", async () => {
    const { pedir, correr } = preparar([500, new Error("red"), 500]);
    expect(await correr()).toMatchObject({ ok: false, motivo: "sin_conexion" });
    expect(pedir).toHaveBeenCalledTimes(3);
  });

  it("un video que Stream rechaza no se repite", async () => {
    const { mandar, correr } = preparar([sube], [400]);
    expect(await correr()).toMatchObject({ ok: false, motivo: "no_sirve" });
    expect(mandar).toHaveBeenCalledOnce();
  });

  it("si no puede grabar, dice por qué y no manda nada", async () => {
    const { mandar, correr } = preparar([{ tipo: "ya_postulado" }]);
    expect(await correr()).toMatchObject({
      motivo: "ya_postulado",
      mensaje: "Ya te postulaste a esta vacante.",
    });
    expect(mandar).not.toHaveBeenCalled();
  });

  it("muestra el mensaje del servidor si pidió esperar", async () => {
    const { correr } = preparar([{ error: { mensaje: "Hiciste muchos intentos." } }]);
    expect(await correr()).toMatchObject({ ok: false, mensaje: "Hiciste muchos intentos." });
  });

  it("uno demasiado pesado ni se intenta", async () => {
    const { pedir, correr } = preparar([]);
    const pesado = { size: 201 * 1024 * 1024 } as Blob;
    expect(await correr(pesado)).toMatchObject({ motivo: "muy_pesado" });
    expect(pedir).not.toHaveBeenCalled();
  });
});
