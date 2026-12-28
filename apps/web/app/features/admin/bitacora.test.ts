import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ACCIONES, textoDeAccion } from "./bitacora";

/** Lo que las migraciones anotan: el primer dato de cada `registrar_auditoria(...)`. */
function accionesDeLaBase(): string[] {
  const carpeta = new URL("../../../../../supabase/migrations/", import.meta.url);
  const encontradas = new Set<string>();
  for (const archivo of readdirSync(carpeta)) {
    const sql = readFileSync(new URL(archivo, carpeta), "utf8");
    for (const [, primero = ""] of sql.matchAll(
      /registrar_auditoria\(\s*(case[\s\S]*?\bend\b|'[^']+')/g,
    )) {
      for (const [, accion = ""] of primero.matchAll(/'([a-z0-9_]+\.[a-z0-9_]+)'/g)) {
        encontradas.add(accion);
      }
    }
  }
  return [...encontradas].sort();
}

it("cada acción que anota la base tiene su texto y su tema", () => {
  const conTexto = Object.values(ACCIONES).flatMap((tema) => Object.keys(tema));
  expect(conTexto.sort()).toEqual(accionesDeLaBase());
});

it("usa el detalle, y enseña la clave de lo que no conoce", () => {
  const texto = (accion: string, detalle = {}, recursoTipo: string | null = null) =>
    textoDeAccion({ accion, detalle, recursoTipo });
  expect(texto("cuenta.estado", { estado: "activo" })).toBe("Reactivó la cuenta");
  expect(texto("postulacion.cambiar_estado", { de: "vista", a: "en_revision" })).toBe(
    "Movió una postulación de vista a en revisión",
  );
  expect(texto("seguridad.cambiar", { a: "pausada" }, "organizacion")).toBe("Pausó la empresa");
  expect(texto("verificacion.resolver", { resultado: "aprobada" }, "rfc")).toBe(
    "Aprobó los datos de un RFC",
  );
  expect(texto("config.editar", { de: 10, a: 12 })).toBe("Cambió un ajuste de 10 a 12");
  expect(texto("config.editar")).toBe("Cambió un ajuste");
  expect(texto("pago.recibir")).toBe("pago.recibir");
  expect(texto("constructor")).toBe("constructor");
});
