import { describe, expect, it } from "vitest";
import { archivoDelCv, documentoDelCv } from "./documento-cv";
import { crearPdfSimulado, renglonesDe } from "./pdf-simulado";
import { aDatosPlantilla } from "./plantilla";
import { cvDePrueba } from "./plantilla.apoyo";

const datos = aDatosPlantilla({
  ...cvDePrueba,
  nombre: "Ana Muñoz <script>",
  resumen: "“Enfermera” con 3 años — urgencias… & más",
});

describe("el CV como documento (RF-13)", () => {
  it.each(["clasico", "moderno", "compacto"] as const)("%s: completo y sin pedir nada", (d) => {
    const html = documentoDelCv(datos, d);
    expect(html).toMatch(/^<!doctype html><html lang="es-MX">/);
    expect(html).toContain("@page { size: 794px 1123px; margin: 0; }");
    expect(html).toContain(".cv-hoja");
    expect(html).toContain(`data-diseno="${d}"`);
    expect(html).not.toContain("data-marca-de-agua");
    // Los estilos y la foto van dentro: nada que bajar de internet.
    expect(html).not.toMatch(/https?:|url\(|<link|@import/);
  });

  it("lo que escribió la persona no se vuelve código", () => {
    const html = documentoDelCv(datos, "clasico");
    expect(html).not.toContain("<script>");
    expect(html).toContain("Ana Muñoz &lt;script&gt;");
  });

  it("el nombre del archivo no lleva acentos ni signos", () => {
    expect(archivoDelCv("José Ñúñez  Peña")).toBe("CV Jose Nunez Pena.pdf");
    expect(archivoDelCv('a"; x=\r\n../b')).toBe("CV a x b.pdf");
    expect(archivoDelCv("李")).toBe("CV InariMex.pdf");
  });
});

describe("el PDF de prueba", () => {
  async function leer(bytes: Uint8Array) {
    const { extractText, getDocumentProxy, getMeta } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text, totalPages } = await extractText(pdf, { mergePages: true });
    return { texto: text, hojas: totalPages, info: (await getMeta(pdf)).info };
  }

  it("se abre, trae título y autor, y su texto se puede seleccionar", async () => {
    const bytes = await crearPdfSimulado().generar({
      html: documentoDelCv(datos, "moderno"),
      titulo: "CV de Ana Muñoz",
      autor: "Ana Muñoz",
    });
    const { texto, hojas, info } = await leer(bytes);
    expect(hojas).toBe(1);
    expect(info).toMatchObject({ Title: "CV de Ana Muñoz", Author: "Ana Muñoz" });
    expect(texto).toContain("Ana Muñoz <script>");
    expect(texto).toContain("“Enfermera” con 3 años — urgencias… & más");
    expect(texto).toContain("mar 2022 – actual");
    expect(bytes.length).toBeLessThan(400 * 1024);
  });

  it("un CV largo sigue en otra hoja y no pierde nada", async () => {
    const largo = Array.from({ length: 200 }, (_, i) => `palabra${i}`).join(" ");
    const html = `<body>${Array.from({ length: 12 }, () => `<p>${largo}</p>`).join("")}<p>fin del CV</p></body>`;
    const { texto, hojas } = await leer(
      await crearPdfSimulado().generar({ html, titulo: "x", autor: "x" }),
    );
    expect(hojas).toBeGreaterThan(1);
    expect(texto.match(/palabra199/g)).toHaveLength(12);
    expect(texto).toContain("fin del CV");
  });

  it("una palabra larguísima se parte", () => {
    expect(
      renglonesDe(`<body><p>${"a".repeat(200)}</p></body>`).map((r) => r.texto.length),
    ).toEqual([88, 88, 24]);
  });
});
