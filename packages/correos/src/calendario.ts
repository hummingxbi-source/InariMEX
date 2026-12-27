/** Un evento para el calendario del celular o de la computadora. */
export type Evento = {
  /** El mismo en todos los correos de una entrevista: así se actualiza en vez de duplicarse. */
  id: string;
  /** Sube con cada cambio; el calendario se queda con el más alto. */
  version: number;
  cancelado: boolean;
  /** Cuándo se emitió. Viene de la base para que un reintento mande lo mismo. */
  emitido: Date;
  inicio: Date;
  minutos: number;
  titulo: string;
  lugar: string | null;
  notas: string[];
  enlace: string;
};

/** Archivo .ics (RFC 5545). En hora universal: cada calendario la muestra en la suya. */
export function enCalendario(e: Evento): string {
  const fin = new Date(e.inicio.getTime() + e.minutos * 60_000);
  const renglones = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//InariMex//Entrevistas//ES",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.id}@inarimex.com`,
    `SEQUENCE:${e.version}`,
    `DTSTAMP:${fecha(e.emitido)}`,
    `DTSTART:${fecha(e.inicio)}`,
    `DTEND:${fecha(fin)}`,
    `STATUS:${e.cancelado ? "CANCELLED" : "CONFIRMED"}`,
    `SUMMARY:${texto(e.titulo)}`,
    ...(e.lugar ? [`LOCATION:${texto(e.lugar)}`] : []),
    `DESCRIPTION:${texto([...e.notas, e.enlace].join("\n"))}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${renglones.map(doblar).join("\r\n")}\r\n`;
}

/** 20270105T160000Z */
const fecha = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");

/** Lo escriben personas: sin esto, un salto de línea podría agregar otros campos al evento. */
const texto = (t: string) =>
  t
    .replace(/[\\;,]/g, "\\$&")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/\p{Cc}/gu, "");

/** Cada renglón mide máximo 75 bytes; lo que sigue empieza con un espacio. */
function doblar(renglon: string): string {
  const medir = new TextEncoder();
  let salida = "";
  let usados = 0;
  for (const letra of renglon) {
    const bytes = medir.encode(letra).length;
    if (usados + bytes > 75) {
      salida += "\r\n ";
      usados = 1;
    }
    salida += letra;
    usados += bytes;
  }
  return salida;
}
