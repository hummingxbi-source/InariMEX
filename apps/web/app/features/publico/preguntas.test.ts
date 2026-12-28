import { expect, it } from "vitest";
import { PARA_CANDIDATOS, PARA_EMPRESAS } from "./preguntas";

const todas = [...PARA_CANDIDATOS, ...PARA_EMPRESAS];

it("cada pregunta tiene su propia dirección", () => {
  const ids = todas.map((p) => p.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z-]+$/);
});

it("no promete lo que espera a Luis: precios, facturas ni un correo de contacto", () => {
  for (const { id, respuesta } of todas) {
    expect(respuesta, id).not.toMatch(/\$\s?\d|factura|@/i);
  }
});

it("son cortas y sin guiones largos", () => {
  for (const { id, pregunta, respuesta } of todas) {
    expect(pregunta, id).toMatch(/^¿.+\?$/);
    expect(respuesta.length, id).toBeLessThan(320);
    expect(respuesta, id).not.toMatch(/[—–]/);
  }
});
