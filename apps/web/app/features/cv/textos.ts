import type {
  AREAS_RESTAURANTES,
  AREAS_SALUD,
  Diseno,
  Disponibilidad,
  Grado,
  Sector,
  Turno,
} from "@inarimex/esquemas";

// Nombres amables de los valores del CV, en español de México.

export const NOMBRE_SECTOR: Record<Sector, string> = {
  salud: "Salud",
  restaurantes: "Restaurantes",
  escuelas: "Escuelas",
};

export const NOMBRE_TURNO: Record<Turno, string> = {
  matutino: "Matutino",
  vespertino: "Vespertino",
  nocturno: "Nocturno",
  mixto: "Mixto",
  fines_de_semana: "Fines de semana",
};

export const NOMBRE_DISPONIBILIDAD: Record<Disponibilidad, string> = {
  inmediata: "De inmediato",
  "15_dias": "En 15 días",
  "1_mes": "En 1 mes",
};

export const NOMBRE_GRADO: Record<Grado, string> = {
  primaria: "Primaria",
  secundaria: "Secundaria",
  preparatoria: "Preparatoria o bachillerato",
  tecnico: "Carrera técnica",
  licenciatura: "Licenciatura",
  maestria: "Maestría",
  doctorado: "Doctorado",
};

// --- Áreas de cada sector en el CV (D-134) ---
export const NOMBRE_AREA_SALUD: Record<(typeof AREAS_SALUD)[number], string> = {
  urgencias: "Urgencias",
  hospitalizacion: "Hospitalización",
  quirofano: "Quirófano",
  terapia_intensiva: "Terapia intensiva",
  consulta_externa: "Consulta externa",
  laboratorio: "Laboratorio",
  farmacia: "Farmacia",
  administrativa: "Administrativa",
};

export const NOMBRE_AREA_RESTAURANTES: Record<(typeof AREAS_RESTAURANTES)[number], string> = {
  cocina: "Cocina",
  piso: "Piso",
  barra: "Barra",
  caja: "Caja",
  limpieza: "Limpieza",
  reparto: "Reparto",
};

export const NOMBRE_DISENO: Record<Diseno, { titulo: string; texto: string }> = {
  clasico: { titulo: "Clásico", texto: "Sobrio, en una columna. Va bien en cualquier lugar." },
  moderno: { titulo: "Moderno", texto: "Con una franja de color y tus datos a un lado." },
  compacto: { titulo: "Compacto", texto: "Aprovecha la hoja si tienes mucha experiencia." },
};

/** Certificaciones sugeridas por sector (RF-10, paso 3). Se reemplazan por el catálogo de C. */
export const CERTIFICACIONES_SUGERIDAS: Record<Sector, string[]> = {
  salud: [
    "Primeros auxilios",
    "Soporte vital básico (BLS)",
    "Manejo de RPBI",
    "Cédula profesional",
  ],
  restaurantes: ["Manejo higiénico de alimentos", "Distintivo H", "Barista", "Atención al cliente"],
  escuelas: [
    "Certificación docente",
    "Primeros auxilios",
    "Inclusión educativa",
    "Inglés (certificado)",
  ],
};

/** Textos de ejemplo de los campos según el sector, para que el ejemplo tenga que ver contigo. */
export type EjemplosSector = {
  puesto: string;
  habilidades: string;
  resumen: string;
  curso: string;
};

const EJEMPLOS_GENERALES: EjemplosSector = {
  puesto: "Ej. Recepcionista",
  habilidades: "Ej. atención al público, trabajo en equipo",
  resumen: "Ej. Tengo 2 años atendiendo clientes. Soy puntual y aprendo rápido.",
  curso: "Ej. Atención al cliente",
};

export const EJEMPLOS_POR_SECTOR: Record<Sector, EjemplosSector> = {
  salud: {
    puesto: "Ej. Enfermera general",
    habilidades: "Ej. curaciones, toma de signos vitales",
    resumen:
      "Ej. Enfermera con 3 años en urgencias. Me gusta el trato con pacientes y trabajo bien en equipo.",
    curso: "Ej. Primeros auxilios",
  },
  restaurantes: {
    puesto: "Ej. Mesero",
    habilidades: "Ej. atención a comensales, manejo de caja",
    resumen:
      "Ej. Mesero con 2 años en restaurante familiar. Soy rápido, amable y me gusta el trabajo en equipo.",
    curso: "Ej. Manejo higiénico de alimentos",
  },
  escuelas: {
    puesto: "Ej. Maestra de primaria",
    habilidades: "Ej. planeación de clases, manejo de grupo",
    resumen:
      "Ej. Maestra con 4 años en primaria. Me gusta enseñar con juegos y trabajar con las familias.",
    curso: "Ej. Certificación docente",
  },
};

export function ejemplosDe(sector: Sector | null | undefined): EjemplosSector {
  return sector ? EJEMPLOS_POR_SECTOR[sector] : EJEMPLOS_GENERALES;
}

/** "9000" o "9,0001" mientras escribes → "9,000" / "90,001": solo dígitos, con comas de miles. */
export function conComasDeMiles(texto: string): string {
  const digitos = texto
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 7);
  return digitos ? Number(digitos).toLocaleString("es-MX") : "";
}

export const PASOS = [
  { clave: "datos", titulo: "Tus datos", ruta: "/candidato/cv/datos" },
  { clave: "experiencia", titulo: "Experiencia", ruta: "/candidato/cv/experiencia" },
  { clave: "formacion", titulo: "Formación", ruta: "/candidato/cv/formacion" },
  { clave: "puesto", titulo: "Lo que buscas", ruta: "/candidato/cv/puesto" },
  { clave: "diseno", titulo: "Diseño", ruta: "/candidato/cv/diseno" },
] as const;

export type ClavePaso = (typeof PASOS)[number]["clave"];

/** "mar 2021" a partir de "2021-03-01". */
export function mesCorto(fecha: string | null): string {
  if (!fecha) return "Actual";
  const [anio, mes] = fecha.split("-");
  const meses = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];
  return `${meses[Number(mes) - 1] ?? ""} ${anio}`;
}

/** Iniciales para cuando no hay foto (RN-04). */
export { iniciales } from "@inarimex/cv-plantillas";
