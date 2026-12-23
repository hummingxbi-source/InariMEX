import type { SupabaseClient } from "@supabase/supabase-js";
import { expect, it, vi } from "vitest";
import type { Sesion } from "../../../nucleo";
import { crearRepositorioBitacora } from "./bitacora";

const fila = (id: number) => ({
  id,
  fecha: "2026-12-22T00:00:00Z",
  accion: "cuenta.estado",
  detalle: { motivo: "x", interno: "no sale", estado: { raro: 1 } },
  actor_rol: "admin",
  con_actor: true,
  actor: null,
  recurso_tipo: "perfil",
  recurso: null,
  empresa_id: null,
  cuenta_id: null,
});
const con = (cuantas: number) => {
  const rpc = vi.fn(async () => ({
    data: Array.from({ length: cuantas }, (_, i) => fila(100 - i)),
    error: null,
  }));
  const cliente = { rpc } as unknown as SupabaseClient;
  return crearRepositorioBitacora({} as Sesion, {}, cliente).consultar({}, null);
};

it("enseña 50 y dice desde dónde seguir solo si hay más", async () => {
  const llena = await con(51);
  expect(llena.renglones).toHaveLength(50);
  expect(llena.siguiente).toBe(51);
  expect((await con(50)).siguiente).toBeNull();
  expect(await con(0)).toEqual({ renglones: [], siguiente: null });
});

it("del detalle solo sale lo que la pantalla sabe mostrar", async () => {
  expect((await con(1)).renglones[0]).toMatchObject({
    detalle: { motivo: "x" },
    actor: { rol: "admin", nombre: null },
  });
  expect((await con(1)).renglones[0]?.detalle).toEqual({ motivo: "x" });
});
