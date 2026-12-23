import type { RepositorioVacantes } from "../repositorios/vacantes";
import type { Vacante } from "../tipos";

/**
 * Lo que un candidato puede ver de una vacante publicada (esquema de salida por rol,
 * ARQUITECTURA 9.2). Sin dirección si la empresa eligió mostrar solo el municipio, y sin datos
 * internos (estado, fechas de revisión).
 */
export type VacanteParaCandidato = Pick<
  Vacante,
  | "id"
  | "titulo"
  | "sector"
  | "area"
  | "plazas"
  | "descripcion"
  | "sueldoMin"
  | "sueldoMax"
  | "jornada"
  | "horasSemana"
  | "camposSector"
  | "turno"
  | "horario"
  | "contrato"
  | "prestaciones"
  | "municipio"
  | "escolaridadMin"
  | "experienciaMinMeses"
  | "habilidades"
  | "pideVideo"
  | "preguntaVideo"
  | "publicadaEn"
  | "venceEn"
  | "slug"
> & {
  empresaNombre: string;
  /** La empresa tiene logo: el Worker lo sirve en /candidato/vacantes/:id/logo (sin dar su id). */
  empresaTieneLogo: boolean;
  direccion: string | null;
};

export function aVacanteParaCandidato(
  v: Vacante & { empresaNombre: string; empresaTieneLogo?: boolean },
): VacanteParaCandidato {
  return {
    id: v.id,
    titulo: v.titulo,
    sector: v.sector,
    area: v.area,
    plazas: v.plazas,
    descripcion: v.descripcion,
    sueldoMin: v.sueldoMin,
    sueldoMax: v.sueldoMax,
    jornada: v.jornada,
    horasSemana: v.horasSemana,
    camposSector: v.camposSector,
    turno: v.turno,
    horario: v.horario,
    contrato: v.contrato,
    prestaciones: v.prestaciones,
    municipio: v.municipio,
    direccion: v.mostrarDireccion ? v.direccion : null,
    escolaridadMin: v.escolaridadMin,
    experienciaMinMeses: v.experienciaMinMeses,
    habilidades: v.habilidades,
    pideVideo: v.pideVideo,
    preguntaVideo: v.preguntaVideo,
    publicadaEn: v.publicadaEn,
    venceEn: v.venceEn,
    slug: v.slug,
    empresaNombre: v.empresaNombre,
    empresaTieneLogo: v.empresaTieneLogo ?? false,
  };
}

/** Lectura para "Vacantes para ti" (A). A ordena por coincidencia; aquí solo se filtra la salida. */
export function crearServicioVacantesPublicadas(deps: { repo: RepositorioVacantes }) {
  return {
    async listar(limite = 50): Promise<VacanteParaCandidato[]> {
      const filas = await deps.repo.listarPublicadas(Math.min(Math.max(limite, 1), 100));
      return filas.map(aVacanteParaCandidato);
    },
  };
}
