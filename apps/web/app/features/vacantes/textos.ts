import type {
  CamposEscuelas,
  CamposRestaurantes,
  CamposSalud,
  CamposSector,
  Contrato,
  EstadoVacante,
  Jornada,
  Prestacion,
  Sector,
} from "@inarimex/esquemas";

// Nombres amables de los valores de empresa y vacante, en español de México (Parte B).
// Los de sector, turno y grado se toman de los del CV (features/cv/textos.ts) para que candidato y
// empresa vean lo mismo.
export { conComasDeMiles, NOMBRE_GRADO, NOMBRE_SECTOR, NOMBRE_TURNO } from "../cv/textos";

export const NOMBRE_JORNADA: Record<Jornada, string> = {
  tiempo_completo: "Tiempo completo",
  medio_tiempo: "Medio tiempo",
  por_horas: "Por horas",
};

export const DETALLE_JORNADA: Record<Jornada, string> = {
  tiempo_completo: "Jornada de ley completa",
  medio_tiempo: "Menos horas que una jornada completa",
  por_horas: "Se paga según las horas trabajadas",
};

/** "Tiempo completo · 40 horas a la semana" para la vista previa. */
export function jornadaConHoras(jornada: Jornada, horasSemana: number | null): string {
  const horas = horasSemana
    ? `${horasSemana} ${horasSemana === 1 ? "hora" : "horas"} a la semana`
    : null;
  return [NOMBRE_JORNADA[jornada], horas].filter(Boolean).join(" · ");
}

export const NOMBRE_CONTRATO: Record<Contrato, string> = {
  planta: "De planta",
  temporal: "Temporal",
  por_proyecto: "Por proyecto",
  honorarios: "Por honorarios",
};

export const DETALLE_CONTRATO: Record<Contrato, string> = {
  planta: "Sin fecha de término",
  temporal: "Por un tiempo definido",
  por_proyecto: "Termina con la obra",
  honorarios: "Da recibo, sin prestaciones",
};

export const NOMBRE_PRESTACION: Record<Prestacion, string> = {
  de_ley: "De ley",
  superiores: "Superiores a la ley",
  vales: "Vales de despensa",
  comedor: "Comedor",
  uniforme: "Uniforme",
  transporte: "Transporte",
  seguro_gastos_medicos: "Seguro de gastos médicos",
  fondo_ahorro: "Fondo de ahorro",
  capacitacion: "Capacitación",
};

// --- Campos por sector (RF-111) ---
export const NOMBRE_ESQUEMA_GUARDIA = {
  "12x24": "12 x 24",
  "12x36": "12 x 36",
  otra: "Otra",
} as const;

export const NOMBRE_CEDULA = {
  requerida: "Sí, cédula requerida",
  no_requerida: "No se requiere cédula",
} as const;

export const NOMBRE_DIA_DESCANSO = {
  entre_semana: "Entre semana",
  fin_de_semana: "Fin de semana",
  rotativo: "Rotativo",
} as const;

export const NOMBRE_NIVEL = {
  preescolar: "Preescolar",
  primaria: "Primaria",
  secundaria: "Secundaria",
  preparatoria: "Preparatoria",
  universidad: "Universidad",
} as const;

export const NOMBRE_DURACION = {
  ciclo_completo: "Ciclo completo",
  semestre: "Semestre",
  incapacidad: "Cubrir una incapacidad",
  indefinido: "Indefinido",
} as const;

/** Los campos del sector, ya en texto, para la vista previa (RF-111). Vacío si aún no se llenan. */
export function detallesSector(
  sector: Sector,
  campos: CamposSector | null,
): { etiqueta: string; valor: string }[] {
  if (!campos) return [];
  const lineas: { etiqueta: string; valor: string }[] = [];
  if (sector === "salud") {
    const c = campos as CamposSalud;
    if (c.guardias) {
      const esquema = c.esquemaGuardia ? NOMBRE_ESQUEMA_GUARDIA[c.esquemaGuardia] : "Sí";
      lineas.push({
        etiqueta: "Guardias",
        valor: c.horarioGuardia ? `${esquema} · ${c.horarioGuardia}` : esquema,
      });
    }
    lineas.push({
      etiqueta: "Cédula profesional",
      valor: c.cedula === "requerida" ? "Requerida" : "No se requiere",
    });
  } else if (sector === "restaurantes") {
    const c = campos as CamposRestaurantes;
    if (c.propinas) {
      lineas.push({
        etiqueta: "Propinas",
        valor: c.propinasAprox
          ? `Sí, aprox. $${c.propinasAprox.toLocaleString("en-US")} al mes`
          : "Sí",
      });
    }
    if (c.turnoPartido) lineas.push({ etiqueta: "Turno", valor: "Partido" });
    lineas.push({ etiqueta: "Día de descanso", valor: NOMBRE_DIA_DESCANSO[c.diaDescanso] });
    if (c.transporteCierre) lineas.push({ etiqueta: "Transporte", valor: "Apoyo al cierre" });
  } else {
    const c = campos as CamposEscuelas;
    lineas.push({ etiqueta: "Nivel", valor: NOMBRE_NIVEL[c.nivel] });
    if (c.materia) lineas.push({ etiqueta: "Materia", valor: c.materia });
    lineas.push({ etiqueta: "Duración", valor: NOMBRE_DURACION[c.duracion] });
    if (c.inicio) lineas.push({ etiqueta: "Empieza", valor: c.inicio });
  }
  return lineas;
}

export const NOMBRE_EXPERIENCIA: Record<number, string> = {
  0: "Sin experiencia",
  6: "6 meses",
  12: "1 año",
  24: "2 años",
  36: "3 años",
  60: "5 años o más",
};

/** Cómo ve la empresa el estado de su vacante. */
export const NOMBRE_ESTADO: Record<EstadoVacante, string> = {
  borrador: "Borrador",
  en_revision: "En revisión",
  publicada: "Publicada",
  pausada: "Pausada",
  cerrada: "Cerrada",
  vencida: "Vencida",
};

/** Ejemplos para los campos, según el sector de la empresa. */
export const EJEMPLOS_VACANTE: Record<
  Sector,
  { titulo: string; area: string; descripcion: string; habilidades: string }
> = {
  salud: {
    titulo: "Ej. Enfermera o enfermero general",
    area: "Ej. Hospitalización",
    descripcion:
      "Ej. Toma de signos vitales, administración de medicamentos y registro en el expediente clínico. Equipo de 8 personas por turno.",
    habilidades: "Ej. Curaciones, Expediente clínico",
  },
  restaurantes: {
    titulo: "Ej. Cocinero o cocinera de línea",
    area: "Ej. Cocina",
    descripcion:
      "Ej. Preparar los platillos de la carta en hora pico, cuidar el orden de tu estación y apoyar con el inventario.",
    habilidades: "Ej. Parrilla, Cocina mexicana",
  },
  escuelas: {
    titulo: "Ej. Maestra o maestro de primaria",
    area: "Ej. Primaria",
    descripcion:
      "Ej. Grupo de tercero de primaria (24 alumnos). Planeación por proyectos y reuniones bimestrales con las familias.",
    habilidades: "Ej. Planeación didáctica, Manejo de grupo",
  },
};

export const PASOS_PUBLICAR = [
  { clave: "puesto", titulo: "Puesto" },
  { clave: "condiciones", titulo: "Condiciones" },
  { clave: "requisitos", titulo: "Requisitos" },
  { clave: "revisar", titulo: "Revisar y publicar" },
] as const;

export type ClavePasoVacante = (typeof PASOS_PUBLICAR)[number]["clave"];

/** Ruta de un paso de una vacante ya creada. */
export const rutaPaso = (id: string, paso: ClavePasoVacante) => `/empresa/vacantes/${id}/${paso}`;

/** "$12,000 a $15,000 al mes". */
export function rangoDeSueldo(min: number | null, max: number | null): string {
  const pesos = (n: number) => `$${n.toLocaleString("en-US")}`;
  if (min === null || max === null) return "Sueldo por definir";
  if (min === max) return `${pesos(min)} al mes`;
  return `${pesos(min)} a ${pesos(max)} al mes`;
}
