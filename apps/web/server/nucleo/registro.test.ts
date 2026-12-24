import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { enmascarar, enmascararTexto, protegerRegistros } from "./registro";

describe("enmascararTexto", () => {
  it.each([
    ["ana.perez+1@correo.test no existe", "[correo] no existe"],
    ["/admin/usuarios?buscar=ana&hoja=2", "/admin/usuarios?buscar=[oculto]&hoja=2"],
    ["/x?siguiente=ana%40correo.test", "/x?siguiente=[correo]"],
    ["/restablecer?token_hash=pkce_abc123", "/restablecer?token_hash=[oculto]"],
    ["Bearer eyJhbGciOi.eyJzdWIi.abc-_1", "Bearer [token]"],
    ["Llama al 55 1234 5678 hoy", "Llama al [teléfono] hoy"],
    ["+52 722 123 4567", "[teléfono]"],
    ["(722) 123-4567", "[teléfono]"],
    ["7221234567", "[teléfono]"],
    ["PEGA900101HMCRRN09", "[curp]"],
    ["RFC PEGA900101AB1 y ABC900101AB1", "RFC [rfc] y [rfc]"],
  ])("oculta %s", (texto, esperado) => {
    expect(enmascararTexto(texto)).toBe(esperado);
  });

  it.each([
    "Falló vacantes: PGRST116",
    "e1000000-0000-4000-8000-000000000012",
    "12345678-1234-1234-1234-123456789012",
    "at correr (server/nucleo/errores.ts:72:11)",
    "2026-12-23T10:11:12.123Z",
    "http://127.0.0.1:55321/rest/v1/vacantes",
  ])("deja igual %s", (texto) => {
    expect(enmascararTexto(texto)).toBe(texto);
  });

  it("corta lo muy largo", () => {
    expect(enmascararTexto("a".repeat(9_000))).toHaveLength(4_001);
  });
});

describe("enmascarar", () => {
  it("oculta por nombre de campo, a cualquier nivel, y no toca el original", () => {
    const datos = { id: "7", persona: { nombre_completo: "Ana Pérez", rol: "candidato" } };
    expect(enmascarar(datos)).toEqual({
      id: "7",
      persona: { nombre_completo: "[oculto]", rol: "candidato" },
    });
    expect(datos.persona.nombre_completo).toBe("Ana Pérez");
  });

  it("conserva los conteos", () => {
    expect(enmascarar({ correos: 3, sin_correo: true, nombre: null })).toEqual({
      correos: 3,
      sin_correo: true,
      nombre: null,
    });
  });

  it("de un error conserva la pila y el código, sin el renglón que manda Postgres", () => {
    const error = Object.assign(new Error("duplicado: ana@correo.test"), {
      code: "23505",
      details: "Key (nombre)=(Ana Pérez) already exists.",
      cause: new Error("tel 5512345678"),
    });
    const limpio = enmascarar(error);
    expect(limpio).toMatchObject({
      error: "Error",
      mensaje: "duplicado: [correo]",
      codigo: "23505",
      pila: expect.stringContaining("registro.test.ts"),
      causa: { mensaje: "tel [teléfono]" },
    });
    expect(JSON.stringify(limpio)).not.toMatch(/Ana|ana@|5512345678/);
  });

  it("no abre objetos como una petición, ni se cicla", () => {
    expect(enmascarar(new Request("https://x.test/?correo=a"))).toBe("[Request]");
    const ciclo: Record<string, unknown> = {};
    ciclo.otro = ciclo;
    expect(JSON.stringify(enmascarar(ciclo))).toContain("[…]");
  });
});

describe("protegerRegistros", () => {
  const consola = () => ({
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    log: vi.fn(),
    warn: vi.fn(),
  });

  it.each(["debug", "error", "info", "log", "warn"] as const)("limpia console.%s", (nivel) => {
    const c = consola();
    const original = c[nivel];
    protegerRegistros(c);
    protegerRegistros(c);
    c[nivel]("fallo", { correo: "ana@correo.test" });
    expect(original).toHaveBeenCalledExactlyOnceWith("fallo", { correo: "[oculto]" });
  });

  it("si no puede leer algo, no tira la petición ni lo deja pasar", () => {
    const c = consola();
    const original = c.error;
    protegerRegistros(c);
    const trampa = {
      get x() {
        throw new Error("ana@correo.test");
      },
    };
    expect(() => c.error("fallo", trampa)).not.toThrow();
    expect(original).toHaveBeenCalledWith("registro_sin_leer");
  });

  it("el Worker la activa al arrancar y Cloudflare no guarda lo que va después del ?", () => {
    const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), "utf8");
    expect(leer("../../workers/app.ts")).toMatch(/^protegerRegistros\(\);$/m);
    expect(leer("../../wrangler.jsonc")).toMatch(/"redact_query_string": true/);
  });
});
