// La entrevista como la ve el candidato, y sus textos (RF-43, RF-99).

export type MomentoDeEntrevista =
  | "por_confirmar"
  | "confirmada"
  | "espera_otra_hora"
  | "en_pausa"
  | "cancelada"
  | "paso";

export type EntrevistaDelCandidato = {
  id: string;
  momento: MomentoDeEntrevista;
  modalidad: "presencial" | "llamada" | "videollamada";
  iniciaEn: string;
  duracionMin: number;
  sucursal: string | null;
  domicilio: string | null;
  domicilioVerificado: boolean;
  enlace: string | null;
  quienRecibe: string | null;
  indicaciones: string | null;
  puedePedirCambio: boolean;
};

/**
 * Lo que se comparte al confirmar (RN-29). Si cambia la regla, cambia aquí y en ningún otro lado
 * (docs/PLAN-PARTE-A.md, sección 4).
 */
export const AVISO_AL_CONFIRMAR = "Al confirmar, la empresa podrá ver tu celular y tu correo.";

const fechaHora = new Intl.DateTimeFormat("es-MX", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Mexico_City",
});

/** "Sábado 9 de enero, 10:00 a.m.", en la hora del centro de México. */
export function cuandoEs(iso: string): string {
  const partes = fechaHora.formatToParts(new Date(iso));
  const p = (tipo: string) => partes.find((x) => x.type === tipo)?.value ?? "";
  const dia = p("weekday");
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${p("day")} de ${p("month")}, ${p("hour")}:${p("minute")} ${p("dayPeriod").replace(/\s/g, " ")}`;
}

/** 30 → "30 minutos"; 60 → "1 hora"; 90 → "1 hora y 30 minutos". */
export function duracion(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  const enHoras = horas > 0 ? `${horas} ${horas === 1 ? "hora" : "horas"}` : "";
  const enMinutos = resto > 0 ? `${resto} minutos` : "";
  return [enHoras, enMinutos].filter(Boolean).join(" y ");
}

export const NOMBRE_MODALIDAD: Record<EntrevistaDelCandidato["modalidad"], string> = {
  presencial: "En persona",
  llamada: "Por llamada",
  videollamada: "Por videollamada",
};

/** Lo que recibe la persona de confianza (RF-99): puesto, empresa, cuándo, dónde y con quién. */
export function textoParaCompartir(
  e: Pick<
    EntrevistaDelCandidato,
    "modalidad" | "iniciaEn" | "sucursal" | "domicilio" | "enlace" | "quienRecibe"
  >,
  puesto: string,
  empresa: string,
): string {
  const donde =
    e.modalidad === "presencial"
      ? [e.sucursal, e.domicilio].filter(Boolean).join(", ")
      : [NOMBRE_MODALIDAD[e.modalidad], e.enlace].filter(Boolean).join(": ");
  return [
    "Tengo una entrevista de trabajo y quiero que lo sepas.",
    `Puesto: ${puesto}`,
    `Empresa: ${empresa}`,
    `Cuándo: ${cuandoEs(e.iniciaEn)} (hora del centro de México)`,
    ...(donde ? [`Dónde: ${donde}`] : []),
    ...(e.quienRecibe ? [`Me recibe: ${e.quienRecibe}`] : []),
  ].join("\n");
}
