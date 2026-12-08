import type { Diseno, Disponibilidad, Grado, Sector, Turno } from "@inarimex/esquemas";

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

export const NOMBRE_DISENO: Record<Diseno, { titulo: string; texto: string }> = {
  clasico: { titulo: "Clásico", texto: "Sobrio, en una columna. Va bien en cualquier lugar." },
  moderno: { titulo: "Moderno", texto: "Con una franja de color y tus datos a un lado." },
  compacto: { titulo: "Compacto", texto: "Aprovecha la hoja si tienes mucha experiencia." },
};

/** Certificaciones sugeridas por sector (RF-10, paso 3). Se reemplazan por el catálogo de C. */
export const CERTIFICACIONES_SUGERIDAS: Record<Sector, string[]> = {
  salud: ["Cédula profesional", "Primeros auxilios", "Manejo de RPBI"],
  restaurantes: ["Manejo higiénico de alimentos", "Distintivo H"],
  escuelas: ["Título profesional", "Certificación docente"],
};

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
