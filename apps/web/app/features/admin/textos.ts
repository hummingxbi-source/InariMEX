// Textos del panel de administración.

export const NOMBRE_REVISION = {
  organizacion: "Empresa nueva",
  sucursal: "Sucursal nueva",
  rfc: "RFC nuevo",
} as const;

export const NOMBRE_ESTADO = {
  sin_datos: "Todavía no manda sus datos",
  en_revision: "En revisión",
  correccion_pedida: "Esperando que corrija",
  rechazada: "Rechazada",
  verificada: "Verificada",
} as const;

const NOMBRE_ANOTACION: Record<string, string> = {
  "resolucion:enviada": "La empresa mandó sus datos",
  "resolucion:aprobada": "Aprobada",
  "resolucion:correccion_pedida": "Se pidió una corrección",
  "resolucion:rechazada": "Rechazada",
  "correo_empresa:enviada": "Se registró con un correo propio",
  "ine:enviada": "Mandó su INE",
  "llamada:aprobada": "Llamada: la empresa la conoce",
  "llamada:rechazada": "Llamada: no se confirmó",
};

export const nombreAnotacion = (tipo: string, resultado: string) =>
  NOMBRE_ANOTACION[`${tipo}:${resultado}`] ?? `${tipo.replaceAll("_", " ")}: ${resultado}`;

const FECHA = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});
export const fechaHora = (iso: string) => FECHA.format(new Date(iso));

/** "Hoy", "Hace 1 día", "Hace 3 días": cuánto lleva esperando. */
export function espera(desde: string, ahora: number): string {
  const dias = Math.floor((ahora - Date.parse(desde)) / 86_400_000);
  if (dias < 1) return "Hace menos de un día";
  return dias === 1 ? "Hace 1 día" : `Hace ${dias} días`;
}
