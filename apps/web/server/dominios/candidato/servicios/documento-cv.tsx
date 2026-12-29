import {
  ALTO_A4,
  ANCHO_A4,
  type DatosPlantilla,
  type DisenoCv,
  PlantillaCv,
} from "@inarimex/cv-plantillas";
import estilos from "@inarimex/cv-plantillas/plantillas.css?raw";
import { renderToStaticMarkup } from "react-dom/server";

/**
 * Hoja A4 sin márgenes (la plantilla trae los suyos), con sus colores y sin partir un renglón. Va en
 * píxeles, como la plantilla: en milímetros la hoja mide medio píxel menos y sale otra en blanco.
 */
const ESTILOS_DE_HOJA = `
@page { size: ${ANCHO_A4}px ${ALTO_A4}px; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; }
.cv-marco, .cv-hoja { overflow: visible; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
.cv-renglon, .cv-cert, .cv-seccion > h2 { break-inside: avoid; }
.cv-seccion > h2 { break-after: avoid; }
`;

/**
 * El CV como documento completo, para hacer el PDF (RF-13): la misma plantilla de la vista previa, sin
 * marca de agua y con los estilos y la foto dentro. No pide nada a internet.
 */
export function documentoDelCv(datos: DatosPlantilla, diseno: DisenoCv): string {
  const documento = (
    <html lang="es-MX">
      <head>
        <meta charSet="utf-8" />
        <title>{tituloDelCv(datos.nombre)}</title>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: hoja de estilos nuestra, sin datos de nadie */}
        <style dangerouslySetInnerHTML={{ __html: estilos + ESTILOS_DE_HOJA }} />
      </head>
      <body>
        <PlantillaCv datos={datos} diseno={diseno} marcaDeAgua={false} />
      </body>
    </html>
  );
  return `<!doctype html>${renderToStaticMarkup(documento)}`;
}

export const tituloDelCv = (nombre: string) => `CV de ${nombre}`;

/** "CV Ana Lopez Ruiz.pdf": sin acentos ni signos, que algunos celulares cambian. */
export function archivoDelCv(nombre: string): string {
  const limpio = nombre
    .normalize("NFD")
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return `CV ${limpio || "InariMex"}.pdf`;
}
