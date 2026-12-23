import type { CamposSector, PreguntaDescarte } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { CamposVacante, Vacante } from "../tipos";

/**
 * Consultas de vacantes con el token del usuario: RLS aplica (ARQUITECTURA 3.1).
 * Estado, fechas y slug los pone la base (privado.reglas_vacante); aquí solo se piden.
 */
export type RepositorioVacantes = {
  /** La vacante si RLS deja verla; null si no existe o no es de quien pide. */
  obtener(id: string): Promise<Vacante | null>;
  /** Vacantes de una empresa, más nuevas primero. Con límite (CONTRIBUTING 8). */
  listarDeEmpresa(empresaId: string, limite: number): Promise<Vacante[]>;
  crear(id: string, empresaId: string, campos: CamposVacante): Promise<void>;
  actualizar(id: string, campos: CamposVacante): Promise<void>;
  /** Pide un cambio de estado (y columnas extra, p. ej. la cobertura al cerrar) y devuelve el estado final. */
  cambiarEstado(
    id: string,
    estado: Vacante["estado"],
    extra?: Record<string, unknown>,
  ): Promise<Vacante["estado"]>;
  /** Renueva la vigencia por 30 días (RF-21). Devuelve la nueva fecha de vencimiento. */
  renovar(id: string): Promise<string>;
  /** Cambios de una vacante publicada que esperan aprobación (RF-98). */
  tieneCambiosPorRevisar(id: string): Promise<boolean>;
  /** Borra un borrador; false si ya no era borrador o RLS no deja (solo borradores se borran). */
  borrarBorrador(id: string): Promise<boolean>;
  /** Preguntas de descarte de una vacante, en orden, con su respuesta esperada (solo el equipo). */
  preguntasDe(vacanteId: string): Promise<PreguntaDescarte[]>;
  /** Reemplaza todas las preguntas de descarte. La base no deja si la vacante ya tiene postulantes. */
  reemplazarPreguntas(vacanteId: string, preguntas: PreguntaDescarte[]): Promise<void>;
  /** Vacantes publicadas y vigentes con el nombre de su empresa (solo las ve un candidato). */
  listarPublicadas(
    limite: number,
  ): Promise<(Vacante & { empresaNombre: string; empresaTieneLogo: boolean })[]>;
};

/** La base rechazó el cambio por una regla (check_violation): estado o datos incompletos. */
export class CambioRechazado extends Error {
  /** `pista`: qué regla falló (hint de privado.reglas_vacante), o undefined. */
  constructor(readonly pista?: string) {
    super("La base rechazó el cambio de la vacante");
    this.name = "CambioRechazado";
  }
}

type Fila = Record<string, unknown>;

/** `campos_sector` llega como jsonb (objeto). Vacío `{}` o nulo = "sin campos de sector todavía". */
function camposSectorDeFila(valor: unknown): CamposSector | null {
  if (!valor || typeof valor !== "object" || Object.keys(valor as object).length === 0) return null;
  return valor as CamposSector;
}

function fallo(operacion: string, error: { code?: string; hint?: string }): never {
  if (error.code === "23514" || error.hint === "sin_permiso") {
    throw new CambioRechazado(error.hint || undefined);
  }
  console.error("vacantes_repositorio_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

const COLUMNAS = `
  id, organizacion_id, sucursal_id, titulo, sector, area, plazas, descripcion, sueldo_min, sueldo_max,
  jornada, horas_semana, campos_sector, turno, horario,
  contrato, prestaciones, municipio, direccion, mostrar_direccion, escolaridad_min,
  experiencia_min_meses, habilidades, pide_video, pregunta_video, estado, publicada_en, vence_en,
  slug, creado_en
`;

export function aVacante(f: Fila): Vacante {
  return {
    id: f.id as string,
    empresaId: f.organizacion_id as string,
    sucursalId: f.sucursal_id as string,
    titulo: f.titulo as string,
    sector: f.sector as Vacante["sector"],
    area: (f.area as string | null) ?? null,
    plazas: (f.plazas as number | null) ?? 1,
    descripcion: (f.descripcion as string | null) ?? null,
    sueldoMin: (f.sueldo_min as number | null) ?? null,
    sueldoMax: (f.sueldo_max as number | null) ?? null,
    jornada: (f.jornada as Vacante["jornada"]) ?? "tiempo_completo",
    horasSemana: (f.horas_semana as number | null) ?? null,
    // campos_sector es jsonb; llega como objeto. Vacío ({}) o nulo se tratan como "sin campos".
    camposSector: camposSectorDeFila(f.campos_sector),
    turno: (f.turno as Vacante["turno"]) ?? null,
    horario: (f.horario as string | null) ?? null,
    contrato: (f.contrato as Vacante["contrato"]) ?? null,
    prestaciones: (f.prestaciones as Vacante["prestaciones"]) ?? [],
    municipio: (f.municipio as string | null) ?? null,
    direccion: (f.direccion as string | null) ?? null,
    mostrarDireccion: f.mostrar_direccion === true,
    escolaridadMin: (f.escolaridad_min as Vacante["escolaridadMin"]) ?? null,
    experienciaMinMeses: (f.experiencia_min_meses as number | null) ?? 0,
    habilidades: (f.habilidades as string[]) ?? [],
    pideVideo: f.pide_video === true,
    preguntaVideo: (f.pregunta_video as string | null) ?? null,
    estado: f.estado as Vacante["estado"],
    publicadaEn: (f.publicada_en as string | null) ?? null,
    venceEn: (f.vence_en as string | null) ?? null,
    slug: (f.slug as string | null) ?? null,
    creadoEn: f.creado_en as string,
  };
}

/** Solo las columnas que vienen en `campos` (undefined = no se toca). */
export function aColumnas(c: CamposVacante): Record<string, unknown> {
  const columnas: Record<string, unknown> = {
    sucursal_id: c.sucursalId,
    titulo: c.titulo,
    sector: c.sector,
    area: c.area,
    plazas: c.plazas,
    descripcion: c.descripcion,
    sueldo_min: c.sueldoMin,
    sueldo_max: c.sueldoMax,
    jornada: c.jornada,
    horas_semana: c.horasSemana,
    campos_sector: c.camposSector,
    turno: c.turno,
    horario: c.horario,
    contrato: c.contrato,
    prestaciones: c.prestaciones,
    municipio: c.municipio,
    direccion: c.direccion,
    mostrar_direccion: c.mostrarDireccion,
    escolaridad_min: c.escolaridadMin,
    experiencia_min_meses: c.experienciaMinMeses,
    habilidades: c.habilidades,
    pide_video: c.pideVideo,
    pregunta_video: c.preguntaVideo,
  };
  return Object.fromEntries(Object.entries(columnas).filter(([, v]) => v !== undefined));
}

export function crearRepositorioVacantes(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioVacantes {
  return {
    async obtener(id) {
      const { data, error } = await cliente
        .from("vacantes")
        .select(COLUMNAS)
        .eq("id", id)
        .maybeSingle();
      if (error) fallo("obtener_vacante", error);
      return data ? aVacante(data as Fila) : null;
    },

    async listarDeEmpresa(empresaId, limite) {
      const { data, error } = await cliente
        .from("vacantes")
        .select(COLUMNAS)
        .eq("organizacion_id", empresaId)
        .order("creado_en", { ascending: false })
        .limit(limite);
      if (error) fallo("listar_vacantes", error);
      return (data as Fila[]).map(aVacante);
    },

    async crear(id, empresaId, campos) {
      const { error } = await cliente
        .from("vacantes")
        .insert({ id, organizacion_id: empresaId, ...aColumnas(campos) });
      if (error) fallo("crear_vacante", error);
    },

    async actualizar(id, campos) {
      const { error } = await cliente.from("vacantes").update(aColumnas(campos)).eq("id", id);
      if (error) fallo("actualizar_vacante", error);
    },

    async cambiarEstado(id, estado, extra = {}) {
      const { data, error } = await cliente
        .from("vacantes")
        .update({ estado, ...extra })
        .eq("id", id)
        .select("estado")
        .maybeSingle();
      if (error) fallo("cambiar_estado_vacante", error);
      if (!data) throw new CambioRechazado();
      return (data as Fila).estado as Vacante["estado"];
    },

    async renovar(id) {
      const { data, error } = await cliente.rpc("renovar_vacante", { p_id: id });
      if (error) fallo("renovar_vacante", error);
      return data as string;
    },

    async borrarBorrador(id) {
      const { data, error } = await cliente
        .from("vacantes")
        .delete()
        .eq("id", id)
        .eq("estado", "borrador")
        .select("id");
      if (error) fallo("borrar_borrador", error);
      return (data ?? []).length > 0;
    },

    async preguntasDe(vacanteId) {
      const { data, error } = await cliente.rpc("preguntas_con_respuesta", {
        p_vacante_id: vacanteId,
      });
      if (error) fallo("preguntas_descarte_leer", error);
      return ((data as Fila[] | null) ?? []).map((f) => ({
        texto: f.texto as string,
        respuestaEsperada: f.respuesta_esperada === true,
      }));
    },

    async reemplazarPreguntas(vacanteId, preguntas) {
      // Reemplazo completo: la base cuida que no se cambien con postulantes (cuidar_preguntas).
      const borrado = await cliente.from("preguntas_descarte").delete().eq("vacante_id", vacanteId);
      if (borrado.error) fallo("preguntas_descarte_borrar", borrado.error);
      if (preguntas.length === 0) return;
      const filas = preguntas.map((p, i) => ({
        vacante_id: vacanteId,
        orden: i + 1,
        texto: p.texto,
        respuesta_esperada: p.respuestaEsperada,
      }));
      const { error } = await cliente.from("preguntas_descarte").insert(filas);
      if (error) fallo("preguntas_descarte_guardar", error);
    },

    async tieneCambiosPorRevisar(id) {
      const { count, error } = await cliente
        .from("cambios_por_revisar")
        .select("id", { count: "exact", head: true })
        .eq("vacante_id", id)
        .eq("estado", "pendiente");
      if (error) fallo("cambios_por_revisar", error);
      return (count ?? 0) > 0;
    },

    async listarPublicadas(limite) {
      const { data, error } = await cliente
        .from("vacantes")
        .select(`${COLUMNAS}, organizaciones ( nombre_comercial, logo_path )`)
        .eq("estado", "publicada")
        .gt("vence_en", new Date().toISOString())
        .order("publicada_en", { ascending: false })
        .limit(limite);
      if (error) fallo("listar_publicadas", error);
      return (data as Fila[]).map((f) => ({
        ...aVacante(f),
        empresaNombre: ((f.organizaciones as Fila | null)?.nombre_comercial as string) ?? "",
        empresaTieneLogo: Boolean((f.organizaciones as Fila | null)?.logo_path),
      }));
    },
  };
}
