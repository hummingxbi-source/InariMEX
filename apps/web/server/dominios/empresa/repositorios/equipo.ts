import type { RolEquipo } from "@inarimex/esquemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import type {
  InvitacionEnviada,
  InvitacionRecibida,
  MiSolicitud,
  PersonaDeEquipo,
  SolicitudRecibida,
} from "../tipos";

/** La base no aceptó el cambio de equipo. `pista` dice qué regla falló. */
export class CambioDeEquipoRechazado extends Error {
  constructor(readonly pista?: string) {
    super("La base no aceptó el cambio de equipo");
    this.name = "CambioDeEquipoRechazado";
  }
}

/** Todo cambio pasa por una función de la base que revisa el rol de quien pide. */
export type RepositorioEquipo = {
  personas(): Promise<PersonaDeEquipo[]>;
  invitaciones(empresaId: string): Promise<InvitacionEnviada[]>;
  solicitudes(): Promise<SolicitudRecibida[]>;
  /** La primera sucursal va aparte; las demás, en la lista extra (D-103). Dueño: ninguna. */
  invitar(correo: string, rol: RolEquipo, sucursales: string[]): Promise<void>;
  cancelarInvitacion(id: string): Promise<void>;
  asignar(perfilId: string, rol: RolEquipo, sucursales: string[]): Promise<void>;
  quitar(perfilId: string): Promise<void>;
  resolverSolicitud(
    id: string,
    decision: { rol: RolEquipo; sucursales: string[] } | null,
  ): Promise<void>;
  misInvitaciones(): Promise<InvitacionRecibida[]>;
  aceptarInvitacion(id: string): Promise<void>;
  miSolicitud(): Promise<MiSolicitud | null>;
  /** Devuelve el nombre comercial de la empresa a la que se pidió acceso. */
  pedirAcceso(rfc: string): Promise<string>;
  /** Lo mismo, quitando antes el registro que dejó a medias. Todo o nada. */
  descartarYPedirAcceso(rfc: string): Promise<string>;
};

type Fila = Record<string, unknown>;

export function crearRepositorioEquipo(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioEquipo {
  async function llamar(funcion: string, parametros?: Fila): Promise<unknown> {
    const { data, error } = await cliente.rpc(funcion, parametros);
    if (!error) return data;
    if (error.hint && /^[a-z_]+$/.test(error.hint)) throw new CambioDeEquipoRechazado(error.hint);
    // Sin correos ni nombres en el registro (RNF-38).
    console.error("equipo_repositorio_fallo", { operacion: funcion, codigo: error.code });
    throw new Error(`Falló ${funcion}`);
  }
  const filas = async (funcion: string) => ((await llamar(funcion)) as Fila[] | null) ?? [];

  return {
    async personas() {
      return (await filas("mi_equipo")).map((f) => ({
        id: f.perfil_id as string,
        nombre: f.nombre as string | null,
        correo: f.correo as string,
        rol: f.rol as RolEquipo,
        puesto: f.puesto as string | null,
        sucursales: f.sucursales as string[],
        soyYo: f.soy_yo === true,
      }));
    },

    async invitaciones(empresaId) {
      const { data, error } = await cliente
        .from("invitaciones_equipo")
        .select("id, correo, rol, sucursal_id, sucursales_extra, vence_en")
        .eq("organizacion_id", empresaId)
        .eq("estado", "enviada")
        .order("creado_en", { ascending: false })
        .limit(100);
      if (error) {
        console.error("equipo_repositorio_fallo", {
          operacion: "invitaciones",
          codigo: error.code,
        });
        throw new Error("Falló invitaciones");
      }
      return (data ?? []).map((f) => ({
        id: f.id,
        correo: f.correo,
        rol: f.rol as RolEquipo,
        sucursalId: f.sucursal_id,
        sucursalIds: [f.sucursal_id, ...((f.sucursales_extra as string[] | null) ?? [])].filter(
          (id): id is string => Boolean(id),
        ),
        venceEn: f.vence_en,
      }));
    },

    async solicitudes() {
      return (await filas("solicitudes_de_mi_equipo")).map((f) => ({
        id: f.id as string,
        nombre: f.nombre as string | null,
        correo: f.correo as string,
      }));
    },

    async invitar(correo, rol, sucursales) {
      const [primera = null, ...demas] = sucursales;
      await llamar("invitar_equipo", {
        p_correo: correo,
        p_rol: rol,
        p_sucursal_id: primera,
        p_sucursales_extra: demas,
      });
    },

    async cancelarInvitacion(id) {
      await llamar("cancelar_invitacion_equipo", { p_id: id });
    },

    async asignar(perfilId, rol, sucursales) {
      await llamar("asignar_miembro", {
        p_perfil_id: perfilId,
        p_rol: rol,
        p_sucursales: sucursales,
      });
    },

    async quitar(perfilId) {
      await llamar("quitar_miembro", { p_perfil_id: perfilId });
    },

    async resolverSolicitud(id, decision) {
      await llamar("resolver_acceso", {
        p_id: id,
        p_aceptar: decision !== null,
        p_rol: decision?.rol ?? null,
        p_sucursal_id: decision?.sucursales[0] ?? null,
        p_sucursales_extra: decision?.sucursales.slice(1) ?? [],
      });
    },

    async misInvitaciones() {
      return (await filas("mis_invitaciones_equipo")).map((f) => ({
        id: f.id as string,
        empresa: f.empresa_nombre as string,
        sucursal: f.sucursal_nombre as string | null,
        rol: f.rol as RolEquipo,
        venceEn: f.vence_en as string,
      }));
    },

    async aceptarInvitacion(id) {
      await llamar("aceptar_invitacion_equipo", { p_id: id });
    },

    async miSolicitud() {
      const [f] = await filas("mi_solicitud_acceso");
      return f
        ? { empresa: f.empresa_nombre as string, estado: f.estado as MiSolicitud["estado"] }
        : null;
    },

    async pedirAcceso(rfc) {
      return (await llamar("pedir_acceso", { p_rfc: rfc })) as string;
    },

    async descartarYPedirAcceso(rfc) {
      return (await llamar("descartar_y_pedir_acceso", { p_rfc: rfc })) as string;
    },
  };
}
