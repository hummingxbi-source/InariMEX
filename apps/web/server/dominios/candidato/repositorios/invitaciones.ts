import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { DatosDeLaInvitacion } from "../tipos";

/**
 * Invitaciones a postularse (RF-116) con el token del candidato: RLS solo deja ver las suyas y la
 * base cambia su estado. Aceptar no pasa por aquí: al postularse, la base la marca aceptada.
 */
export type RepositorioInvitaciones = {
  /** Sin contestar y sin vencer, de vacantes que todavía puede ver. La más nueva primero. */
  vigentes(): Promise<DatosDeLaInvitacion[]>;
  /** false si no es suya, no existe o ya la contestó. */
  rechazar(id: string): Promise<boolean>;
};

type Fila = {
  id: string;
  vacante_id: string;
  vence_en: string;
  vacantes: {
    titulo: string;
    organizaciones: { nombre_comercial: string; logo_path: string | null } | null;
    sucursales: { nombre_corto: string | null; nombre_propio: string | null } | null;
  } | null;
};

function fallo(operacion: string, error: { code?: string }): never {
  console.error("candidato_invitacion_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioInvitaciones(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioInvitaciones {
  return {
    async vigentes() {
      // `!inner`: una vacante cerrada o en pausa no se ve por RLS, y su invitación tampoco.
      const { data, error } = await cliente
        .from("invitaciones")
        .select(
          `id, vacante_id, vence_en,
           vacantes!inner ( titulo,
             organizaciones ( nombre_comercial, logo_path ),
             sucursales ( nombre_corto, nombre_propio ) )`,
        )
        .eq("estado", "enviada")
        .gt("vence_en", new Date().toISOString())
        .order("creado_en", { ascending: false })
        .limit(20);
      if (error) fallo("listar_invitaciones", error);
      return ((data ?? []) as unknown as Fila[]).flatMap((f) =>
        f.vacantes?.organizaciones
          ? [
              {
                id: f.id,
                vacanteId: f.vacante_id,
                titulo: f.vacantes.titulo,
                nombreComercial: f.vacantes.organizaciones.nombre_comercial,
                nombreCorto: f.vacantes.sucursales?.nombre_corto ?? null,
                nombrePropio: f.vacantes.sucursales?.nombre_propio ?? null,
                tieneLogo: f.vacantes.organizaciones.logo_path !== null,
                venceEn: f.vence_en,
              },
            ]
          : [],
      );
    },

    async rechazar(id) {
      const { error } = await cliente.rpc("rechazar_invitacion", { p_id: id });
      if (!error) return true;
      if (error.hint === "sin_permiso") return false;
      fallo("rechazar_invitacion", error);
    },
  };
}
