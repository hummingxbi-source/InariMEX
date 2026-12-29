import type { Diseno } from "@inarimex/esquemas";
import { NOMBRE_DISENO } from "./textos";

// Textos de comprar y descargar el CV en PDF (RF-13, D-186). Los montos llegan del servidor, en centavos.

export type Momento = "en_proceso" | "lista" | "vencida" | "rechazada";

/** Lo que ve la persona de una compra. Los demás datos se quedan en el servidor. */
export type CompraParaTi = {
  id: string;
  momento: Momento;
  diseno: Diseno;
  centavos: number;
  creadaEn: string;
  pagadaEn: string | null;
  vigenteHasta: string | null;
};

export const NOMBRE_MOMENTO: Record<Momento, string> = {
  en_proceso: "Pago en proceso",
  lista: "Pagado",
  vencida: "Pagado, ya venció",
  rechazada: "El pago no pasó",
};

/** "$49" o "$49.50". */
export function precio(centavos: number): string {
  const conCentavos = centavos % 100 !== 0;
  return `$${(centavos / 100).toLocaleString("es-MX", {
    minimumFractionDigits: conCentavos ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export const totalDe = (centavos: number) => (centavos === 0 ? "Sin costo" : precio(centavos));

export const nombreDeCompra = (diseno: Diseno) =>
  `CV en PDF, diseño ${NOMBRE_DISENO[diseno].titulo}`;

/** Para dictarlo o escribirlo: las primeras 8 letras del identificador. */
export const folioDe = (id: string) => id.slice(0, 8).toUpperCase();

const dia = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Mexico_City",
});
/** "27 de enero de 2027", en el centro de México. */
export const diaLargo = (iso: string) => dia.format(new Date(iso));

export const rutaDelArchivo = (id: string) => `/candidato/cv/compras/${id}/archivo`;
