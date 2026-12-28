import { expect, it, vi } from "vitest";
import { EntradaInvalida } from "../../../nucleo";
import { crearServicioAjustes } from "./ajustes";

const fila = (clave: string, valor: number, minimo: number, maximo: number, decimales = 0) => ({
  clave,
  valor,
  minimo,
  maximo,
  decimales,
});
const SUELDO = "vacantes.salario_minimo_mensual";
const RECORDAR = "vacantes.dias_recordar_sin_atender";
const PAUSAR = "vacantes.dias_pausar_sin_atender";
const igual = { [SUELDO]: "10588.65", [RECORDAR]: "7", [PAUSAR]: "14" };

function montar() {
  const poner = vi.fn(async () => {});
  const ver = async () => [
    fila(SUELDO, 10588.65, 10588.65, 50000, 2),
    fila(RECORDAR, 7, 2, 30),
    fila(PAUSAR, 14, 3, 60),
  ];
  return { poner, servicio: crearServicioAjustes({ ver, poner }) };
}
const camposDe = async (formulario: Record<string, unknown>) => {
  const { poner, servicio } = montar();
  const error = await servicio.cambiar(formulario).catch((e) => e);
  expect(error).toBeInstanceOf(EntradaInvalida);
  expect(poner).not.toHaveBeenCalled();
  return Object.keys((error as EntradaInvalida).campos);
};

it("guarda solo lo que cambió, y acepta comas en los miles", async () => {
  const { poner, servicio } = montar();
  expect(await servicio.cambiar({ ...igual, [SUELDO]: "11,200.50", otro: "9" })).toBe(true);
  expect(poner).toHaveBeenCalledExactlyOnceWith({ [SUELDO]: 11200.5 });
});

it("sin cambios no guarda", async () => {
  const { poner, servicio } = montar();
  expect(await servicio.cambiar(igual)).toBe(false);
  expect(poner).not.toHaveBeenCalled();
});

it("señala cada campo que no sirve y no guarda nada", async () => {
  expect(await camposDe({ ...igual, [SUELDO]: "9000", [RECORDAR]: "2.5" })).toEqual([
    SUELDO,
    RECORDAR,
  ]);
  for (const malo of ["", "31", "1e1", "-3", "siete"]) {
    expect(await camposDe({ ...igual, [RECORDAR]: malo })).toEqual([RECORDAR]);
  }
});

it("la pausa va después del recordatorio", async () => {
  expect(await camposDe({ ...igual, [RECORDAR]: "14" })).toEqual([PAUSAR]);
});
