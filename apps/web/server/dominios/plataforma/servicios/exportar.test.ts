import { describe, expect, it } from "vitest";
import { aCsv, crearServicioExportar } from "./exportar";

const una = (valor: string | number | boolean | null) =>
  aCsv({ a: "A" }, [{ a: valor }]).split("\r\n")[1];

describe("exportar a CSV", () => {
  it.each(["=1+1", "+52", "-2", "@SUM(A1)", "\t=1", "  =1"])("no deja correr fórmulas: %j", (v) => {
    expect(una(v)).toBe(`'${v}`);
  });

  it("protege comas, comillas y saltos de línea", () => {
    expect(una('Café "Luna", S.A.')).toBe('"Café ""Luna"", S.A."');
    expect(aCsv({ a: "A" }, [{ a: "uno\ndos" }])).toContain('"uno\ndos"');
    expect(una('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"');
  });

  it("escribe números, sí o no, y vacíos", () => {
    expect([una(-5), una(true), una(false), una(null)]).toEqual(["-5", "Sí", "No", ""]);
  });

  it("solo saca las columnas de la lista, con la fecha de México en el nombre", async () => {
    const repo = { lista: async () => [{ nombre: "Ana", correo: "a@b.test", celular: "55" }] };
    const servicio = crearServicioExportar(repo, () => new Date("2026-12-24T05:00:00Z"));
    const { nombre, contenido } = await servicio.csv("candidatos");
    expect(nombre).toBe("inarimex-candidatos-2026-12-23.csv");
    expect(contenido.startsWith("\uFEFFNombre,Correo,")).toBe(true);
    expect(contenido).toContain("Ana,a@b.test,,,,,,,\r\n");
    expect(contenido).not.toContain("55");
  });

  it("sin datos deja los encabezados", () => {
    expect(aCsv({ a: "A", b: "B" }, [])).toBe("\uFEFFA,B\r\n");
  });
});
