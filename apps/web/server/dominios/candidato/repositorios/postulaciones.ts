import type { RespuestaDescarte } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type {
  EstadoPostulacion,
  EventoPostulacion,
  PostulacionResumen,
  PreguntaDeVacante,
} from "../tipos";

/**
 * Postulaciones del candidato (RF-33, RF-36) con su token: las funciones de C (D-026) sacan a la
 * persona de la sesión y RLS aplica en el historial. Este repositorio nunca manda el id del
 * candidato. No decide permisos: traduce las pistas de error de la base.
 */
export type MotivoRechazo =
  | "sin_permiso"
  | "cv_incompleto"
  | "vacante_no_disponible"
  | "ya_postulado"
  | "transicion_invalida"
  | "faltan_respuestas"
  | "falta_video"
  | "espera_para_volver";

/** `desde` solo viene con `espera_para_volver`: cuándo puede volver a postularse (ISO en UTC). */
export type RechazoAlPostular =
  | { ok: false; motivo: Exclude<MotivoRechazo, "espera_para_volver"> }
  | { ok: false; motivo: "espera_para_volver"; desde: string };

export type RepositorioPostulaciones = {
  postularme(
    vacanteId: string,
    respuestas: RespuestaDescarte[],
  ): Promise<{ ok: true; id: string } | RechazoAlPostular>;
  /** Las preguntas de Sí o No de una vacante, en su orden (RN-15). */
  preguntas(vacanteId: string): Promise<PreguntaDeVacante[]>;
  listar(): Promise<PostulacionResumen[]>;
  eventos(postulacionIds: string[]): Promise<EventoPostulacion[]>;
  /** Si mandó un video y todavía existe (RN-16). */
  tieneVideo(postulacionId: string): Promise<boolean>;
  retirar(postulacionId: string): Promise<{ ok: true } | { ok: false; motivo: MotivoRechazo }>;
};

const MOTIVOS: readonly MotivoRechazo[] = [
  "sin_permiso",
  "cv_incompleto",
  "vacante_no_disponible",
  "ya_postulado",
  "transicion_invalida",
  "faltan_respuestas",
  "falta_video",
  "espera_para_volver",
];

type ErrorBase = {
  code?: string;
  hint?: string | null;
  details?: string | null;
  message?: string;
};

/** Un rechazo esperado (con pista) se devuelve; cualquier otro error se lanza sin detalles. */
function motivoDe(operacion: string, error: ErrorBase): MotivoRechazo {
  const pista = error.hint as MotivoRechazo | undefined;
  if (pista && MOTIVOS.includes(pista)) return pista;
  console.error("candidato_postulacion_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

type FilaResumen = {
  id: string;
  vacante_id: string;
  estado: EstadoPostulacion;
  coincidencia: number;
  creado_en: string;
  actualizado_en: string;
  titulo: string;
  empresa_nombre: string;
  municipio: string | null;
  sueldo_min: number | null;
  sueldo_max: number | null;
  turno: PostulacionResumen["turno"];
  vacante_abierta: boolean;
};

export function crearRepositorioPostulaciones(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioPostulaciones {
  return {
    async postularme(vacanteId, respuestas) {
      const { data, error } = await cliente.rpc("postularme", {
        p_vacante_id: vacanteId,
        p_respuestas:
          respuestas.length > 0
            ? respuestas.map((r) => ({ pregunta_id: r.preguntaId, respuesta: r.respuesta }))
            : null,
      });
      if (!error) return { ok: true, id: data as string };
      const motivo = motivoDe("postularme", error);
      if (motivo !== "espera_para_volver") return { ok: false, motivo };
      const desde = error.details ?? "";
      if (Number.isNaN(Date.parse(desde))) throw new Error("Falló leer cuándo puede volver");
      return { ok: false, motivo, desde };
    },

    async preguntas(vacanteId) {
      // `respuesta_esperada` no se pide: la base tampoco deja leerla (D-041).
      const { data, error } = await cliente
        .from("preguntas_descarte")
        .select("id, texto")
        .eq("vacante_id", vacanteId)
        .order("orden", { ascending: true })
        .limit(5);
      if (error) {
        console.error("candidato_postulacion_fallo", {
          operacion: "preguntas",
          codigo: error.code,
        });
        throw new Error("Falló leer las preguntas de la vacante");
      }
      return (data ?? []) as PreguntaDeVacante[];
    },

    async listar() {
      const { data, error } = await cliente.rpc("mis_postulaciones");
      if (error) {
        console.error("candidato_postulacion_fallo", { operacion: "listar", codigo: error.code });
        throw new Error("Falló listar postulaciones");
      }
      return ((data ?? []) as FilaResumen[]).map((f) => ({
        id: f.id,
        vacanteId: f.vacante_id,
        estado: f.estado,
        coincidencia: f.coincidencia,
        creadaEn: f.creado_en,
        actualizadaEn: f.actualizado_en,
        titulo: f.titulo,
        empresaNombre: f.empresa_nombre,
        municipio: f.municipio,
        sueldoMin: f.sueldo_min,
        sueldoMax: f.sueldo_max,
        turno: f.turno,
        vacanteAbierta: f.vacante_abierta,
      }));
    },

    async eventos(postulacionIds) {
      if (postulacionIds.length === 0) return [];
      // Sin actor_id: el candidato no necesita saber qué persona de la empresa movió su proceso.
      const { data, error } = await cliente
        .from("postulacion_eventos")
        .select("postulacion_id, a_estado, nota, actor_rol, creado_en")
        .in("postulacion_id", postulacionIds)
        .order("creado_en", { ascending: true })
        .order("id", { ascending: true });
      if (error) {
        console.error("candidato_postulacion_fallo", { operacion: "eventos", codigo: error.code });
        throw new Error("Falló leer el historial");
      }
      return (data ?? []).map((f) => ({
        postulacionId: f.postulacion_id as string,
        estado: f.a_estado as EstadoPostulacion,
        nota: (f.nota as string | null) ?? null,
        porEmpresa: f.actor_rol === "empresa" || f.actor_rol === "admin",
        fecha: f.creado_en as string,
      }));
    },

    async tieneVideo(postulacionId) {
      // La base decide quién puede saberlo (D-129).
      const { data, error } = await cliente.rpc("video_de_postulacion", {
        p_postulacion_id: postulacionId,
      });
      if (error) {
        console.error("candidato_postulacion_fallo", { operacion: "video", codigo: error.code });
        throw new Error("Falló leer si hay video");
      }
      return data !== null;
    },

    async retirar(postulacionId) {
      const { error } = await cliente.rpc("cambiar_estado_postulacion", {
        p_postulacion_id: postulacionId,
        p_nuevo_estado: "retirada",
        p_nota: null,
      });
      if (error) return { ok: false, motivo: motivoDe("retirar", error) };
      return { ok: true };
    },
  };
}
