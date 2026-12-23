import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { datosDeConstancia } from "../servicios/constancia";
import { leerTextoDePdf } from "./lector-pdf";

// PDF inventado (fixtures/constancia-ficticia.pdf): dice en su primera línea que no es real.
describe("lector de PDF (D-075)", () => {
  it("saca el texto de una constancia y de ahí sus datos", async () => {
    const bytes = new Uint8Array(
      await readFile(new URL("./fixtures/constancia-ficticia.pdf", import.meta.url)),
    );
    const texto = await leerTextoDePdf(bytes);
    expect(texto).toContain("CONSTANCIA DE SITUACIÓN FISCAL");
    expect(datosDeConstancia(texto ?? "")).toMatchObject({
      rfc: "CPR010203AB1",
      razonSocial: "CLINICA DE PRUEBA SC",
      cpFiscal: "50000",
      estatus: "ACTIVO",
    });
  });

  it("con algo que no es PDF regresa null sin romper", async () => {
    expect(await leerTextoDePdf(new TextEncoder().encode("%PDF-1.4 roto"))).toBeNull();
  });
});
