import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { ComparativoSucursal, EstadisticasVacante, TasaDeRespuesta } from "../tipos";

/**
 * Estadísticas por vacante (EMPRESA-CIERRE 4.5) con el token de la empresa. La base decide el
 * permiso (`privado.atiendo_vacante`) y solo devuelve conteos; una vacante que no puedes ver sale
 * vacía. El comparativo entre sucursales es solo para el dueño. La tasa de respuesta es de la
 * organización.
 */
export type RepositorioEstadisticas = {
  /** Null si la vacante no existe o no la puedes ver. */
  deVacante(vacanteId: string): Promise<EstadisticasVacante | null>;
  comparativoSucursales(): Promise<ComparativoSucursal[]>;
  /** Null si no eres miembro de una empresa. */
  tasaDeRespuesta(): Promise<TasaDeRespuesta | null>;
};

type Fila = Record<string, unknown>;

function fallo(operacion: string, error: { code?: string }): never {
  console.error("empresa_estadisticas_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

/** Minutos que llegan como número o null; nunca negativos. */
function minutos(valor: unknown): number | null {
  const n = valor as number | null;
  return typeof n === "number" ? Math.max(0, Math.round(n)) : null;
}

export function crearRepositorioEstadisticas(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioEstadisticas {
  return {
    async deVacante(vacanteId) {
      const { data, error } = await cliente
        .rpc("estadisticas_de_vacante", { p_vacante_id: vacanteId })
        .maybeSingle();
      if (error) fallo("estadisticas_de_vacante", error);
      if (!data) return null;
      const f = data as Fila;
      return {
        vistas: (f.vistas as number) ?? 0,
        postulaciones: (f.postulaciones as number) ?? 0,
        cumplenDescarte: (f.cumplen_descarte as number) ?? 0,
        tienePreguntas: Boolean(f.tiene_preguntas),
        porEtapa: {
          enviada: (f.etapa_enviada as number) ?? 0,
          vista: (f.etapa_vista as number) ?? 0,
          en_revision: (f.etapa_en_revision as number) ?? 0,
          entrevista: (f.etapa_entrevista as number) ?? 0,
          contratado: (f.etapa_contratado as number) ?? 0,
          descartado: (f.etapa_descartado as number) ?? 0,
          retirada: 0,
        },
        minutosPrimeraRespuesta: minutos(f.minutos_primera_respuesta),
        contratados: (f.contratados as number) ?? 0,
        plazas: (f.plazas as number) ?? 0,
      };
    },

    async tasaDeRespuesta() {
      const { data, error } = await cliente.rpc("tasa_de_respuesta").maybeSingle();
      if (error) fallo("tasa_de_respuesta", error);
      if (!data) return null;
      const f = data as Fila;
      return {
        total: (f.total as number) ?? 0,
        respondidas: (f.respondidas as number) ?? 0,
        porcentaje: (f.porcentaje as number) ?? 0,
      };
    },

    async comparativoSucursales() {
      const { data, error } = await cliente.rpc("comparativo_sucursales");
      if (error) fallo("comparativo_sucursales", error);
      return ((data ?? []) as Fila[]).map((s) => ({
        sucursalId: s.sucursal_id as string,
        nombreCorto: (s.nombre_corto as string | null) ?? null,
        municipio: (s.municipio as string | null) ?? null,
        vacantesActivas: (s.vacantes_activas as number) ?? 0,
        postulaciones: (s.postulaciones as number) ?? 0,
        contratados: (s.contratados as number) ?? 0,
        minutosPrimeraRespuesta: minutos(s.minutos_primera_respuesta),
      }));
    },
  };
}
