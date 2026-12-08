import type { CSSProperties } from "react";

// Colores de la marca (REQUERIMIENTOS 9.1) como valores fijos: la plantilla también se imprime a PDF
// fuera de la app, así que no depende de las variables CSS de packages/ui.
export const COLOR = {
  navy: "#1C3561",
  navy900: "#0F1F3D",
  sky600: "#44699E",
  sky100: "#E6EEF8",
  orange: "#F3842E",
  orangeTexto: "#A95216",
  tinta: "#1F2A3F",
  tintaSuave: "#3A4B6B",
  tintaTenue: "#55627C",
  linea: "#C9D2E1",
  blanco: "#FFFFFF",
} as const;

/** A4 a 96 ppp: 210 × 297 mm. */
export const ANCHO_A4 = 794;
export const ALTO_A4 = 1123;

export const hoja: CSSProperties = {
  width: ANCHO_A4,
  minHeight: ALTO_A4,
  background: COLOR.blanco,
  color: COLOR.tinta,
  fontFamily: '"DM Sans", system-ui, -apple-system, "Segoe UI", sans-serif',
  fontSize: 13,
  lineHeight: 1.45,
  position: "relative",
  boxSizing: "border-box",
  overflow: "hidden",
};
