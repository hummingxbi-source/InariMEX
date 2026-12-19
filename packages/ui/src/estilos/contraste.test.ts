import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// RNF-06: texto con contraste de al menos 4.5:1 (WCAG 2.2 AA). Lee los valores reales de tokens.css.
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const colores = Object.fromEntries(
  [...css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]),
) as Record<string, string>;

function luminancia(hex: string) {
  const canales = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = canales.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(texto: string, fondo: string) {
  const a = luminancia(texto);
  const b = luminancia(fondo);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Pares texto / fondo que usan los componentes.
const pares: Array<[string, string]> = [
  ["navy", "paper"],
  ["navy", "paper-2"],
  ["ink-soft", "paper"],
  ["ink-muted", "paper"],
  ["ink-muted", "paper-2"],
  ["sky-600", "paper"],
  ["orange-texto", "paper"],
  ["orange-texto", "paper-2"],
  ["orange-texto", "orange-100"],
  ["navy", "orange"],
  ["navy", "orange-300"],
  ["paper-2", "navy"],
  ["paper-2", "navy-700"],
  ["paper", "navy-900"],
  ["navy", "sky-100"],
  ["sky-600", "paper-2"],
  ["navy", "orange-100"],
  ["cumple", "cumple-fondo"],
  ["no-cumple", "no-cumple-fondo"],
  ["no-cumple", "paper"],
  ["cumple", "paper"],
  ["sector-salud", "paper"],
  ["sector-restaurantes", "paper"],
  ["sector-escuelas", "paper"],
];

describe("contraste de los tokens", () => {
  it("lee los colores de tokens.css", () => {
    expect(Object.keys(colores).length).toBeGreaterThan(20);
  });

  it.each(pares)("%s sobre %s cumple 4.5:1", (texto, fondo) => {
    const t = colores[texto];
    const f = colores[fondo];
    expect(t, `falta --color-${texto}`).toBeDefined();
    expect(f, `falta --color-${fondo}`).toBeDefined();
    expect(contraste(t as string, f as string)).toBeGreaterThanOrEqual(4.5);
  });
});
