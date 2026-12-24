import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { Entrevista } from "../tipos";

/**
 * Entrevistas de una postulación (RF-43) con el token de la empresa. RLS deja ver y la base valida
 * permisos y horarios; aquí nunca se escribe `estado` a mano: todo pasa por `agendar_entrevista`,
 * `reprogramar_entrevista` y `terminar_entrevista` (D-057, Fase 0).
 */
export type RechazoEntrevista =
  | "sin_permiso"
  | "transicion_invalida"
  | "solo_lectura"
  | "maximo_de_cambios"
  | "fecha_no_valida"
  | "domicilio_no_verificado"
  | "enlace_no_valido";

export type DatosAgendar = {
  modalidad: "presencial" | "llamada" | "videollamada";
  iniciaEn: string;
  duracionMin: number;
  sucursalId?: string;
  enlace?: string;
  quienRecibe?: string;
  indicaciones?: string;
};

type Resultado<T> = { ok: true; valor: T } | { ok: false; motivo: RechazoEntrevista };

export type RepositorioEntrevistas = {
  deLaPostulacion(postulacionId: string): Promise<Entrevista[]>;
  agendar(postulacionId: string, datos: DatosAgendar): Promise<Resultado<string>>;
  reprogramar(entrevistaId: string, iniciaEn: string): Promise<Resultado<null>>;
  terminar(
    entrevistaId: string,
    estado: "cancelada" | "realizada" | "no_se_presento",
  ): Promise<Resultado<null>>;
};

type Fila = Record<string, unknown>;

function fallo(operacion: string, error: { code?: string }): never {
  console.error("empresa_entrevistas_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

const MOTIVOS: RechazoEntrevista[] = [
  "sin_permiso",
  "transicion_invalida",
  "solo_lectura",
  "maximo_de_cambios",
  "fecha_no_valida",
  "domicilio_no_verificado",
  "enlace_no_valido",
];

function motivoDe(error: { hint?: unknown }): RechazoEntrevista | null {
  return MOTIVOS.includes(error.hint as RechazoEntrevista)
    ? (error.hint as RechazoEntrevista)
    : null;
}

export function crearRepositorioEntrevistas(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioEntrevistas {
  return {
    async deLaPostulacion(postulacionId) {
      const { data, error } = await cliente
        .from("entrevistas")
        .select(
          "id, numero, modalidad, inicia_en, duracion_min, enlace, quien_recibe, indicaciones, estado, respuesta, confirmada_en, cambios_horario",
        )
        .eq("postulacion_id", postulacionId)
        .order("numero", { ascending: true });
      if (error) fallo("listar_entrevistas", error);
      return ((data ?? []) as Fila[]).map((e) => ({
        id: e.id as string,
        numero: e.numero as number,
        modalidad: e.modalidad as Entrevista["modalidad"],
        iniciaEn: e.inicia_en as string,
        duracionMin: e.duracion_min as number,
        enlace: (e.enlace as string | null) ?? null,
        quienRecibe: (e.quien_recibe as string | null) ?? null,
        indicaciones: (e.indicaciones as string | null) ?? null,
        estado: e.estado as Entrevista["estado"],
        respuesta: (e.respuesta as string | null) ?? null,
        confirmadaEn: (e.confirmada_en as string | null) ?? null,
        cambiosHorario: (e.cambios_horario as number | null) ?? 0,
      }));
    },

    async agendar(postulacionId, datos) {
      const { data, error } = await cliente.rpc("agendar_entrevista", {
        p_postulacion_id: postulacionId,
        p_modalidad: datos.modalidad,
        p_inicia_en: datos.iniciaEn,
        p_sucursal_id: datos.sucursalId ?? null,
        p_enlace: datos.enlace ?? null,
        p_quien_recibe: datos.quienRecibe ?? null,
        p_indicaciones: datos.indicaciones ?? null,
        p_duracion_min: datos.duracionMin,
      });
      if (!error) return { ok: true, valor: data as string };
      const motivo = motivoDe(error);
      if (motivo) return { ok: false, motivo };
      fallo("agendar_entrevista", error);
    },

    async reprogramar(entrevistaId, iniciaEn) {
      const { error } = await cliente.rpc("reprogramar_entrevista", {
        p_id: entrevistaId,
        p_inicia_en: iniciaEn,
      });
      if (!error) return { ok: true, valor: null };
      const motivo = motivoDe(error);
      if (motivo) return { ok: false, motivo };
      fallo("reprogramar_entrevista", error);
    },

    async terminar(entrevistaId, estado) {
      const { error } = await cliente.rpc("terminar_entrevista", {
        p_id: entrevistaId,
        p_estado: estado,
      });
      if (!error) return { ok: true, valor: null };
      const motivo = motivoDe(error);
      if (motivo) return { ok: false, motivo };
      fallo("terminar_entrevista", error);
    },
  };
}
