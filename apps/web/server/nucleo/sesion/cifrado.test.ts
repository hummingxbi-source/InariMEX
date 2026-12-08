import { describe, expect, it } from "vitest";
import { OTRO_SECRETO, SECRETO } from "../pruebas/apoyo";
import { cifrar, descifrar } from "./cifrado";

describe("cifrado de la sesión", () => {
  it("descifra lo que cifró", async () => {
    const token = await cifrar("hola", SECRETO, "ctx");
    expect(await descifrar(token, SECRETO, "ctx")).toBe("hola");
  });

  it("no deja el texto a la vista y usa un iv distinto cada vez", async () => {
    const a = await cifrar("dato-secreto", SECRETO, "ctx");
    const b = await cifrar("dato-secreto", SECRETO, "ctx");
    expect(a).not.toContain("dato-secreto");
    expect(a).not.toBe(b);
  });

  it("rechaza un token alterado", async () => {
    const token = await cifrar("hola", SECRETO, "ctx");
    // Se cambia un carácter de en medio: el último puede llevar solo bits de relleno.
    const i = token.length - 6;
    const alterado = token.slice(0, i) + (token[i] === "A" ? "B" : "A") + token.slice(i + 1);
    expect(await descifrar(alterado, SECRETO, "ctx")).toBeNull();
  });

  it("rechaza con otro secreto o en otro contexto", async () => {
    const token = await cifrar("hola", SECRETO, "ctx");
    expect(await descifrar(token, OTRO_SECRETO, "ctx")).toBeNull();
    expect(await descifrar(token, SECRETO, "otro")).toBeNull();
  });

  it("rechaza basura sin lanzar error", async () => {
    for (const basura of ["", "v1", "v1.a.b.c", "v2.abc.def", "v1.!!!.???"]) {
      expect(await descifrar(basura, SECRETO, "ctx")).toBeNull();
    }
  });
});
