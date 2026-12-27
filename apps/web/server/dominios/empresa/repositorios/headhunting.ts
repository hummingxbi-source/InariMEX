import type { DatosHeadhunting } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type { PerfilTerna, SolicitudHeadhunting } from "../tipos";

/**
 * Headhunting (RF-70, RF-72) con el token de la empresa. RLS deja a dueño y encargado pedir y leer;
 * la terna se lee cuando está lista y la empresa contesta cada perfil. Luis lo atiende desde el panel.
 */
export type RepositorioHeadhunting = {
  solicitudes(): Promise<SolicitudHeadhunting[]>;
  crear(datos: DatosHeadhunting): Promise<void>;
  terna(solicitudId: string): Promise<PerfilTerna[]>;
  responderTerna(
    solicitudId: string,
    posicion: number,
    respuesta: "interesa" | "no_interesa",
  ): Promise<void>;
  sucursales(): Promise<{ id: string; nombre: string }[]>;
};

type Fila = Record<string, unknown>;

function fallo(operacion: string, error: { code?: string }): never {
  console.error("empresa_headhunting_fallo", { operacion, codigo: error.code });
  throw new Error(`Falló ${operacion}`);
}

export function crearRepositorioHeadhunting(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioHeadhunting {
  return {
    async solicitudes() {
      const { data, error } = await cliente
        .from("headhunting_solicitudes")
        .select("id, puesto, sector, plazas, sueldo_min, sueldo_max, detalles, estado, creado_en")
        .order("creado_en", { ascending: false });
      if (error) fallo("listar_headhunting", error);
      return ((data ?? []) as Fila[]).map((s) => ({
        id: s.id as string,
        puesto: s.puesto as string,
        sector: s.sector as SolicitudHeadhunting["sector"],
        plazas: s.plazas as number,
        sueldoMin: (s.sueldo_min as number | null) ?? null,
        sueldoMax: (s.sueldo_max as number | null) ?? null,
        detalles: s.detalles as string,
        estado: s.estado as SolicitudHeadhunting["estado"],
        creadoEn: s.creado_en as string,
      }));
    },

    async crear(datos) {
      const { error } = await cliente.from("headhunting_solicitudes").insert({
        sucursal_id: datos.sucursalId,
        puesto: datos.puesto,
        sector: datos.sector,
        plazas: datos.plazas,
        sueldo_min: datos.sueldoMin ?? null,
        sueldo_max: datos.sueldoMax ?? null,
        detalles: datos.detalles,
      });
      if (error) fallo("crear_headhunting", error);
    },

    async terna(solicitudId) {
      const { data, error } = await cliente
        .from("headhunting_ternas")
        .select("posicion, nombre, resumen, respuesta")
        .eq("solicitud_id", solicitudId)
        .order("posicion", { ascending: true });
      if (error) fallo("terna_headhunting", error);
      return ((data ?? []) as Fila[]).map((t) => ({
        posicion: t.posicion as number,
        nombre: t.nombre as string,
        resumen: t.resumen as string,
        respuesta: (t.respuesta as PerfilTerna["respuesta"]) ?? null,
      }));
    },

    async responderTerna(solicitudId, posicion, respuesta) {
      const { error } = await cliente
        .from("headhunting_ternas")
        .update({ respuesta })
        .eq("solicitud_id", solicitudId)
        .eq("posicion", posicion);
      if (error) fallo("responder_terna", error);
    },

    async sucursales() {
      const { data, error } = await cliente
        .from("sucursales")
        .select("id, nombre_corto, nombre_propio, estado")
        .eq("estado", "activa")
        .order("creado_en", { ascending: true });
      if (error) fallo("sucursales_headhunting", error);
      return ((data ?? []) as Fila[]).map((s) => ({
        id: s.id as string,
        nombre:
          (s.nombre_propio as string | null) ?? (s.nombre_corto as string | null) ?? "Mi sucursal",
      }));
    },
  };
}
