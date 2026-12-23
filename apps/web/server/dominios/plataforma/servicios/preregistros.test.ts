import { describe, expect, it, vi } from "vitest";
import type { RepositorioPreregistros } from "../repositorios/preregistros";
import { ResolucionRechazada } from "../repositorios/verificacion";
import { crearServicioPreregistros, leerCsv, leerPreregistros } from "./preregistros";

const bytes = (texto: string) => new TextEncoder().encode(texto);
const mensajeDe = (texto: string): string => {
  try {
    leerPreregistros(texto);
  } catch (error) {
    return (error as { campos: { archivo: string } }).campos.archivo;
  }
  return "";
};

describe("leer el archivo", () => {
  it("acepta lo que guarda Excel: marca inicial, punto y coma, comillas y renglones vacíos", () => {
    const texto =
      '\uFEFFNúmero;Tipo;Correo;Sector\r\n1;Candidato;" ANA@x.mx ";\r\n;;;\r\n2;empresa;b@x.mx;Salud\r\n';
    expect(leerPreregistros(texto)).toEqual([
      { numero: 1, tipo: "candidato", correo: "ana@x.mx", sector: null },
      { numero: 2, tipo: "empresa", correo: "b@x.mx", sector: "salud" },
    ]);
  });

  it("ignora las columnas de más, en cualquier orden", () => {
    const texto = 'nombre,correo,sector,numero,tipo\n"López, ""Ana""",a@x.mx,Otro,3,candidato';
    expect(leerPreregistros(texto)).toEqual([
      { numero: 3, tipo: "candidato", correo: "a@x.mx", sector: "otro" },
    ]);
  });

  it("cuenta bien las líneas aunque una celda traiga saltos", () => {
    expect(leerCsv('a,"b\nc"\nd,e').map((r) => r.linea)).toEqual([1, 3]);
  });

  it("dice qué línea está mal sin repetir el dato", () => {
    const mensaje = mensajeDe(
      "numero,tipo,correo,sector\n1,candidato,no-es-correo,\n0,empresa,a@x.mx,",
    );
    expect(mensaje).toBe("No importé nada. Revisa: línea 2 (correo), línea 3 (numero).");
  });

  it.each([
    ["", "le falta la columna"],
    ["numero,tipo,correo\n1,candidato,a@x.mx", "la columna sector"],
    ["numero,tipo,correo,sector\n", "no trae ningún registro"],
    ['numero,tipo,correo,sector\n1,candidato,"a@x.mx,', "comillas"],
  ])("explica qué le pasa a %j", (texto, parte) => {
    expect(mensajeDe(texto)).toContain(parte);
  });
});

describe("importar", () => {
  const con = (importar: unknown) =>
    crearServicioPreregistros({ importar } as unknown as RepositorioPreregistros);
  const archivo = bytes("numero,tipo,correo,sector\n1,candidato,a@x.mx,\n2,candidato,a@x.mx,");

  it("dice cuántos entraron y cuántos ya estaban", async () => {
    const servicio = con(vi.fn().mockResolvedValue({ nuevos: 1, reconocidos: 0 }));
    expect(await servicio.importar(archivo)).toEqual({ nuevos: 1, reconocidos: 0, repetidos: 1 });
  });

  it("explica un número con dos correos y un archivo que no es texto", async () => {
    const servicio = con(vi.fn().mockRejectedValue(new ResolucionRechazada("numero_repetido")));
    await expect(servicio.importar(archivo)).rejects.toMatchObject({
      campos: { archivo: expect.stringContaining("dos correos") },
    });
    await expect(servicio.importar(new Uint8Array([0x50, 0xff, 0xfe]))).rejects.toMatchObject({
      campos: { archivo: expect.stringContaining("CSV UTF-8") },
    });
  });
});
