import type { DatosReporte } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { type ConEmpresa, type EstadoSeguridad, fallo } from "./verificacion";

export type TipoReporte = "vacante" | "candidato";
export type NivelReporte = "peligro" | "engano" | "otro";
export type EstadoReporte = "abierto" | "procede" | "no_procede";

export type OpcionesDeReporte = {
  titulo: string;
  empresa: string;
  /** El candidato reportado. Null si es una vacante. */
  persona: string | null;
  yaReportado: boolean;
  motivos: { clave: string; nivel: NivelReporte; texto: string }[];
};

export type ReporteEnCola = {
  tipo: "reporte";
  nivel: NivelReporte;
  id: string;
  empresaId: string;
  empresa: string;
  detalle: string;
  /** Desde cuándo espera. */
  desde: string;
};

/** Una empresa contestó un reporte ya cerrado y nadie ha leído lo que dijo. */
export type RespuestaEnCola = Omit<ReporteEnCola, "tipo" | "nivel"> & { tipo: "respuesta" };

export type RespuestaDeEmpresa = {
  id: string;
  texto: string;
  /** Null si quien la escribió ya borró su cuenta. */
  nombre: string | null;
  fecha: string;
  nueva: boolean;
};

export type ReporteResumido = {
  id: string;
  motivo: string;
  estado: EstadoReporte;
  fecha: string;
};

/** Foto o captura que mandó quien reporta. */
export type TipoEvidencia = "image/jpeg" | "image/png" | "image/webp";

type Parte = { id: string; nombre: string | null; seguridad: EstadoSeguridad };
export type Reporte = {
  id: string;
  tipo: TipoReporte;
  nivel: NivelReporte;
  motivo: string;
  /** Null: se borró junto con la cuenta de quien lo escribió. */
  relato: string | null;
  ocurrioEn: string | null;
  creadoEn: string;
  estado: EstadoReporte;
  nota: string | null;
  resueltoEn: string | null;
  empresa: Parte;
  sucursal: Parte | null;
  vacante: Parte | null;
  candidato: { id: string; nombre: string | null } | null;
  reporta: { id: string; nombre: string | null } | null;
  /** Otras personas que reportaron lo mismo en 90 días. */
  otros: number;
  descartadosDeQuienReporta: number;
  /** De la primera a la última. */
  respuestas: RespuestaDeEmpresa[];
  /** Cambios al resultado después de cerrarlo. `nota` es la de la primera decisión. */
  correcciones: {
    id: number;
    estado: Exclude<EstadoReporte, "abierto">;
    nota: string;
    fecha: string;
  }[];
};

const EVIDENCIAS = "evidencias";
const MAXIMO_EN_COLA = 100;
const MAXIMO_HISTORIAL = 50;

/** Con el token de quien tiene la sesión: la base decide qué puede reportar y quién lee la cola. */
export function crearRepositorioReportes(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
) {
  async function historial(columna: "organizacion_id" | "candidato_id", id: string) {
    const { data, error } = await cliente
      .from("reportes")
      .select("id, estado, creado_en, reporte_motivos!inner(texto)")
      .eq(columna, id)
      .eq("tipo", columna === "candidato_id" ? "candidato" : "vacante")
      .order("creado_en", { ascending: false })
      .limit(MAXIMO_HISTORIAL);
    if (error) fallo("historial_reportes", error);
    return (data ?? []).map(
      (r): ReporteResumido => ({
        id: r.id,
        motivo: (r as unknown as { reporte_motivos: { texto: string } }).reporte_motivos.texto,
        estado: r.estado,
        fecha: r.creado_en,
      }),
    );
  }

  return {
    /** Null si no existe o no le toca. */
    async opciones(tipo: TipoReporte, id: string): Promise<OpcionesDeReporte | null> {
      const { data, error } = await cliente.rpc("opciones_de_reporte", { p_tipo: tipo, p_id: id });
      if (error) fallo("opciones_de_reporte", error);
      if (!data) return null;
      return {
        titulo: data.titulo,
        empresa: data.empresa,
        persona: data.persona,
        yaReportado: data.ya_reportado,
        motivos: data.motivos ?? [],
      };
    },

    async reportar(tipo: TipoReporte, id: string, datos: DatosReporte): Promise<string> {
      const { data, error } = await cliente.rpc("reportar", {
        p_tipo: tipo,
        p_id: id,
        p_motivo: datos.motivo,
        p_relato: datos.relato,
        p_ocurrio: datos.ocurrio ?? null,
      });
      if (error) fallo("reportar", error);
      return data;
    },

    /** Solo la acepta de quien hizo el reporte, en su primera hora. Nunca reemplaza otra. */
    async guardarEvidencia(id: string, bytes: Uint8Array, tipo: TipoEvidencia): Promise<void> {
      const { error } = await cliente.storage
        .from(EVIDENCIAS)
        .upload(`${id}/${crypto.randomUUID()}`, bytes, { contentType: tipo, upsert: false });
      if (error) fallo("guardar_evidencia");
    },

    /** Los nombres de sus archivos, del primero al último. */
    async evidencias(id: string): Promise<string[]> {
      const { data, error } = await cliente.storage
        .from(EVIDENCIAS)
        .list(id, { sortBy: { column: "created_at", order: "asc" } });
      if (error) fallo("evidencias");
      return (data ?? []).map((a) => a.name);
    },

    async leerEvidencia(id: string, archivo: string) {
      const { data, error } = await cliente.storage.from(EVIDENCIAS).download(`${id}/${archivo}`);
      if (error || !data) return null;
      return { bytes: await data.arrayBuffer(), tipoMime: data.type };
    },

    /** Deja en la bitácora quién la abrió. */
    async evidenciaAbierta(id: string): Promise<void> {
      const { error } = await cliente.rpc("evidencia_abierta", { p_reporte_id: id });
      if (error) fallo("evidencia_abierta", error);
    },

    /** Los de peligro primero y, dentro de cada nivel, el que lleva más tiempo esperando. */
    async cola(): Promise<ReporteEnCola[]> {
      const { data, error } = await cliente
        .from("reportes")
        .select(
          `id, nivel, organizacion_id, creado_en, reporte_motivos!inner(texto),
           organizaciones!inner(nombre_comercial)`,
        )
        .eq("estado", "abierto")
        // Alfabético al revés: peligro, otro, engaño. Solo importa que peligro no se quede fuera.
        .order("nivel", { ascending: false })
        .order("creado_en", { ascending: true })
        .limit(MAXIMO_EN_COLA);
      if (error) fallo("cola_reportes", error);
      return (data ?? []).map((r) => {
        const f = r as unknown as ConEmpresa & { reporte_motivos: { texto: string } };
        return {
          tipo: "reporte" as const,
          nivel: r.nivel,
          id: r.id,
          empresaId: r.organizacion_id,
          empresa: f.organizaciones.nombre_comercial,
          detalle: f.reporte_motivos.texto,
          desde: r.creado_en,
        };
      });
    },

    async respuestas(): Promise<RespuestaEnCola[]> {
      const { data, error } = await cliente.rpc("respuestas_por_revisar");
      if (error) fallo("respuestas_por_revisar", error);
      type Fila = {
        id: string;
        empresa_id: string;
        empresa: string;
        motivo: string;
        desde: string;
      };
      return ((data ?? []) as Fila[]).map((r) => ({
        tipo: "respuesta",
        id: r.id,
        empresaId: r.empresa_id,
        empresa: r.empresa,
        detalle: r.motivo,
        desde: r.desde,
      }));
    },

    async revisarRespuesta(id: string, respuestaId: string): Promise<void> {
      const { error } = await cliente.rpc("revisar_respuesta", {
        p_reporte_id: id,
        p_respuesta_id: respuestaId,
      });
      if (error) fallo("revisar_respuesta", error);
    },

    /** De sus vacantes, no los que ella hizo. */
    deEmpresa: (id: string) => historial("organizacion_id", id),
    deCandidato: (id: string) => historial("candidato_id", id),

    async ver(id: string): Promise<Reporte | null> {
      const { data, error } = await cliente.rpc("ver_reporte", { p_id: id });
      if (error) fallo("ver_reporte", error);
      if (!data) return null;
      return {
        id: data.id,
        tipo: data.tipo,
        nivel: data.nivel,
        motivo: data.motivo,
        relato: data.relato,
        ocurrioEn: data.ocurrio_en,
        creadoEn: data.creado_en,
        estado: data.estado,
        nota: data.nota,
        resueltoEn: data.resuelto_en,
        empresa: data.empresa,
        sucursal: data.sucursal,
        vacante: data.vacante,
        candidato: data.candidato,
        reporta: data.reporta,
        otros: data.otros,
        descartadosDeQuienReporta: data.descartados_de_quien_reporta,
        respuestas: (
          data.respuestas as (Omit<RespuestaDeEmpresa, "fecha"> & { creado_en: string })[]
        ).map((a) => ({
          id: a.id,
          texto: a.texto,
          nombre: a.nombre,
          fecha: a.creado_en,
          nueva: a.nueva,
        })),
        correcciones: (
          data.correcciones as (Omit<Reporte["correcciones"][number], "fecha"> & {
            creado_en: string;
          })[]
        ).map((c) => ({ id: c.id, estado: c.estado, nota: c.nota, fecha: c.creado_en })),
      };
    },

    async resolver(id: string, procede: boolean, nota: string, mensaje: string): Promise<void> {
      const { error } = await cliente.rpc("resolver_reporte", {
        p_id: id,
        p_procede: procede,
        p_nota: nota,
        p_mensaje: mensaje || null,
      });
      if (error) fallo("resolver_reporte", error);
    },

    async corregir(id: string, procede: boolean, nota: string, mensaje: string): Promise<void> {
      const { error } = await cliente.rpc("corregir_reporte", {
        p_id: id,
        p_procede: procede,
        p_nota: nota,
        p_mensaje: mensaje || null,
      });
      if (error) fallo("corregir_reporte", error);
    },

    async cambiarSeguridad(
      objeto: "vacante" | "sucursal",
      id: string,
      estado: "normal" | "pausada",
      motivo: string,
    ): Promise<void> {
      const { error } = await cliente.rpc("cambiar_seguridad", {
        p_objeto: objeto,
        p_id: id,
        p_estado: estado,
        p_motivo: motivo || null,
      });
      if (error) fallo("cambiar_seguridad", error);
    },
  };
}

export type RepositorioReportes = ReturnType<typeof crearRepositorioReportes>;
