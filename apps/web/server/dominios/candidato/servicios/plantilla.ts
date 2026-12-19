import type { DatosPlantilla } from "@inarimex/cv-plantillas";
import type { Cv } from "../tipos";

// Convierte el CV del dominio en lo que dibuja la plantilla (vista previa y PDF).
// Aquí viven los textos del CV impreso; los de la interfaz viven en app/features/cv/textos.ts.

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const GRADO: Record<string, string> = {
  primaria: "Primaria",
  secundaria: "Secundaria",
  preparatoria: "Preparatoria",
  tecnico: "Carrera técnica",
  licenciatura: "Licenciatura",
  maestria: "Maestría",
  doctorado: "Doctorado",
};
const TURNO: Record<string, string> = {
  matutino: "matutino",
  vespertino: "vespertino",
  nocturno: "nocturno",
  mixto: "mixto",
  fines_de_semana: "fines de semana",
};
const DISPONIBILIDAD: Record<string, string> = {
  inmediata: "Disponible de inmediato",
  "15_dias": "Disponible en 15 días",
  "1_mes": "Disponible en 1 mes",
};

const mes = (fecha: string) => {
  const [anio, m] = fecha.split("-");
  return `${MESES[Number(m) - 1] ?? ""} ${anio}`;
};

const pesos = (n: number) => `$${n.toLocaleString("es-MX")}`;

/** "55 1234 5678" para que se lea fácil en papel. */
export function formatoCelular(celular: string): string {
  return celular.length === 10
    ? `${celular.slice(0, 2)} ${celular.slice(2, 6)} ${celular.slice(6)}`
    : celular;
}

function lista(textos: string[]): string {
  if (textos.length <= 1) return textos.join("");
  return `${textos.slice(0, -1).join(", ")} y ${textos[textos.length - 1]}`;
}

export function aDatosPlantilla(cv: Cv, fotoUrl: string | null = null): DatosPlantilla {
  const preferencias: string[] = [];
  if (cv.turnos.length > 0) {
    const turnos = cv.turnos.map((t) => TURNO[t] ?? t);
    preferencias.push(`Turno ${lista(turnos)}`);
  }
  if (cv.disponibilidad) preferencias.push(DISPONIBILIDAD[cv.disponibilidad] ?? "");
  if (cv.sueldoMin !== null && cv.sueldoMax !== null) {
    preferencias.push(`Sueldo esperado: ${pesos(cv.sueldoMin)} a ${pesos(cv.sueldoMax)}`);
  } else if (cv.sueldoMin !== null) {
    preferencias.push(`Sueldo esperado desde ${pesos(cv.sueldoMin)}`);
  }

  return {
    nombre: cv.nombre ?? "Tu nombre",
    puesto: cv.puestoDeseado,
    contacto: [cv.correo, cv.celular && formatoCelular(cv.celular), cv.municipio].filter(
      (c): c is string => Boolean(c),
    ),
    fotoUrl,
    resumen: cv.resumen,
    experiencias: cv.sinExperiencia
      ? []
      : cv.experiencias.map((e) => ({
          puesto: e.puesto,
          empresa: e.empresa,
          periodo: `${mes(e.inicio)} – ${e.fin ? mes(e.fin) : "actual"}`,
          actividades: e.actividades,
        })),
    formaciones: cv.formaciones.map((f) => ({
      titulo: f.carrera
        ? `${GRADO[f.grado] ?? f.grado} en ${f.carrera}`
        : (GRADO[f.grado] ?? f.grado),
      escuela: f.escuela,
      periodo: f.enCurso
        ? `${f.inicio ?? ""} – en curso`.trim()
        : [f.inicio, f.fin].filter((a) => a !== null).join(" – "),
      detalle: f.cedula ? `Cédula profesional ${f.cedula}` : null,
    })),
    certificaciones: cv.certificaciones.map((c) => ({
      nombre: c.nombre,
      detalle: [c.emisor, c.anio].filter((v) => v !== null && v !== "").join(", ") || null,
    })),
    habilidades: cv.habilidades,
    idiomas: cv.idiomas,
    preferencias,
  };
}
