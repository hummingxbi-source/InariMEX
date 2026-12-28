// Textos del panel de administración.

export const NOMBRE_REVISION = {
  organizacion: "Empresa nueva",
  sucursal: "Sucursal nueva",
  rfc: "RFC nuevo",
  vacante: "Vacante por publicar",
  cambio: "Cambios por aprobar",
  reporte_peligro: "Reporte de peligro",
  reporte_engano: "Reporte de engaño",
  reporte_otro: "Reporte",
  respuesta_reporte: "Contestó un reporte",
  headhunting: "Pidió headhunting",
  terna_contestada: "Contestó la terna",
} as const;

export const NOMBRE_ESTADO_REPORTE = {
  abierto: "Por revisar",
  procede: "Sí pasó",
  no_procede: "No procede",
} as const;

export const NOMBRE_HEADHUNTING = {
  recibida: "Nueva",
  en_busqueda: "En búsqueda",
  terna_lista: "Terna enviada",
  cerrada: "Cerrada",
  cancelada: "Cancelada",
} as const;

export const NOMBRE_ESTADO = {
  sin_datos: "Todavía no manda sus datos",
  en_revision: "En revisión",
  correccion_pedida: "Esperando que corrija",
  rechazada: "Rechazada",
  verificada: "Verificada",
} as const;

export const NOMBRE_SEGURIDAD = {
  normal: "Activa",
  pausada: "Pausada",
  suspendida: "Suspendida",
  cierre_solicitado: "En cierre",
} as const;

export const NOMBRE_ROL = { candidato: "Candidato", empresa: "Empresa" } as const;

export const NOMBRE_CUENTA = { activo: "Activa", suspendido: "Suspendida" } as const;

export type EstadoSeguridad = keyof typeof NOMBRE_SEGURIDAD;

const NOMBRE_ANOTACION: Record<string, string> = {
  "resolucion:enviada": "La empresa mandó sus datos",
  "resolucion:aprobada": "Aprobada",
  "resolucion:correccion_pedida": "Se pidió una corrección",
  "resolucion:rechazada": "Rechazada",
  "correo_empresa:enviada": "Se registró con un correo propio",
  "ine:enviada": "Mandó su INE",
  "llamada:aprobada": "Llamada: la empresa la conoce",
  "lista_69b:aprobada": "Lista 69-B: ya se revisó",
  "llamada:rechazada": "Llamada: no se confirmó",
};

/** Qué quiere decir cada situación de la lista 69-B. */
export const SITUACION_69B = {
  presunto: "presunto: el SAT sospecha que da facturas falsas, y todavía lo puede aclarar",
  definitivo: "definitivo: el SAT ya resolvió que da facturas falsas",
} as const;

export const LISTA_69B_SAT =
  "https://www.sat.gob.mx/minisitio/DatosAbiertos/contribuyentes_publicados.html";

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

const DIA = 86_400_000;
// El centro de México no cambia de horario desde 2022.
const CENTRO_DE_MEXICO = -6 * 3_600_000;

/**
 * Si ya pasó 1 día hábil. Lo que llega en fin de semana cuenta desde el lunes; los días festivos no se
 * descuentan. Misma regla que `privado.plazo_de_un_dia_habil` en la base.
 */
export function pasoElPlazo(desde: string, ahora: number): boolean {
  let t = Date.parse(desde) + CENTRO_DE_MEXICO;
  const dia = new Date(t).getUTCDay();
  if (dia === 0 || dia === 6) t = (Math.floor(t / DIA) + (dia === 6 ? 2 : 1)) * DIA;
  t += dia === 5 ? 3 * DIA : DIA;
  return t - CENTRO_DE_MEXICO <= ahora;
}
