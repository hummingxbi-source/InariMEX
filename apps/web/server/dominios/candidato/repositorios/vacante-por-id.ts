import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { VacanteParaCandidato } from "../../empresa";

/**
 * Una vacante publicada por su id, con el token del candidato (D-163, D-180). RLS solo deja ver las
 * publicadas, vigentes y sin pausa. Es lo mismo que B entrega en su lista, pero sin depender de que la
 * vacante esté entre las 100 más nuevas.
 */
export type RepositorioVacantePorId = {
  /** null si no existe o ya no se puede ver. */
  leer(id: string): Promise<VacanteParaCandidato | null>;
};

const COLUMNAS = `
  id, titulo, sector, area, plazas, descripcion, sueldo_min, sueldo_max, jornada, horas_semana,
  campos_sector, turno, horario, contrato, prestaciones, municipio, direccion, mostrar_direccion,
  escolaridad_min, experiencia_min_meses, habilidades, pide_video, pregunta_video, publicada_en,
  vence_en, slug, organizaciones ( nombre_comercial, logo_path )
`;

type Fila = {
  id: string;
  titulo: string;
  sector: VacanteParaCandidato["sector"];
  area: string | null;
  plazas: number | null;
  descripcion: string | null;
  sueldo_min: number | null;
  sueldo_max: number | null;
  jornada: VacanteParaCandidato["jornada"] | null;
  horas_semana: number | null;
  campos_sector: VacanteParaCandidato["camposSector"];
  turno: VacanteParaCandidato["turno"];
  horario: string | null;
  contrato: VacanteParaCandidato["contrato"];
  prestaciones: VacanteParaCandidato["prestaciones"] | null;
  municipio: string | null;
  direccion: string | null;
  mostrar_direccion: boolean;
  escolaridad_min: VacanteParaCandidato["escolaridadMin"];
  experiencia_min_meses: number | null;
  habilidades: string[] | null;
  pide_video: boolean;
  pregunta_video: string | null;
  publicada_en: string | null;
  vence_en: string | null;
  slug: string | null;
  organizaciones: { nombre_comercial: string; logo_path: string | null } | null;
};

/** `{}` y nulo son lo mismo: todavía sin campos del sector. */
const conCampos = (c: Fila["campos_sector"]) => (c && Object.keys(c).length > 0 ? c : null);

export function crearRepositorioVacantePorId(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioVacantePorId {
  return {
    async leer(id) {
      const { data, error } = await cliente
        .from("vacantes")
        .select(COLUMNAS)
        .eq("id", id)
        .maybeSingle();
      if (error) {
        console.error("candidato_vacante_fallo", { operacion: "por_id", codigo: error.code });
        throw new Error("Falló leer la vacante");
      }
      const f = data as unknown as Fila | null;
      if (!f) return null;
      return {
        id: f.id,
        titulo: f.titulo,
        sector: f.sector,
        area: f.area,
        plazas: f.plazas ?? 1,
        descripcion: f.descripcion,
        sueldoMin: f.sueldo_min,
        sueldoMax: f.sueldo_max,
        jornada: f.jornada ?? "tiempo_completo",
        horasSemana: f.horas_semana,
        camposSector: conCampos(f.campos_sector),
        turno: f.turno,
        horario: f.horario,
        contrato: f.contrato,
        prestaciones: f.prestaciones ?? [],
        municipio: f.municipio,
        // La empresa puede elegir que solo se vea el municipio (RF-20).
        direccion: f.mostrar_direccion ? f.direccion : null,
        escolaridadMin: f.escolaridad_min,
        experienciaMinMeses: f.experiencia_min_meses ?? 0,
        habilidades: f.habilidades ?? [],
        pideVideo: f.pide_video,
        preguntaVideo: f.pregunta_video,
        publicadaEn: f.publicada_en,
        venceEn: f.vence_en,
        slug: f.slug,
        empresaNombre: f.organizaciones?.nombre_comercial ?? "",
        empresaTieneLogo: Boolean(f.organizaciones?.logo_path),
      };
    },
  };
}
