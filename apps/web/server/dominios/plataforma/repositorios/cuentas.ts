import type { SupabaseClient } from "@supabase/supabase-js";
import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";
import { fallo } from "./verificacion";

export type RolDeCuenta = "candidato" | "empresa";
export type EstadoDeCuenta = "activo" | "suspendido";

export type CuentaEncontrada = {
  id: string;
  nombre: string | null;
  correo: string;
  rol: RolDeCuenta;
  estado: EstadoDeCuenta;
};

export type Cuenta = CuentaEncontrada & {
  creadaEn: string;
  correoConfirmado: boolean;
  ultimaEntrada: string | null;
  postulaciones: number;
  empresa: { id: string; nombre: string; puesto: string } | null;
  unicoDueno: boolean;
};

export type CambioDeCuenta = { id: number; estado: string; motivo: string | null; fecha: string };

/** Con el token del administrador: la base exige su segundo factor. No usa la llave de servicio. */
export type RepositorioCuentas = {
  /** Sin texto, las suspendidas. */
  buscar(texto: string | null): Promise<CuentaEncontrada[]>;
  ver(id: string): Promise<Cuenta | null>;
  /** Lo más nuevo primero. */
  historial(id: string): Promise<CambioDeCuenta[]>;
  cambiarEstado(id: string, estado: EstadoDeCuenta, motivo: string): Promise<void>;
  /** La foto va aparte: la base no puede borrar archivos. */
  borrarFoto(id: string): Promise<void>;
  borrar(id: string, motivo: string): Promise<void>;
};

export function crearRepositorioCuentas(
  sesion: Sesion,
  env: object,
  cliente: SupabaseClient = clienteDeUsuario(sesion, env),
): RepositorioCuentas {
  return {
    async buscar(texto) {
      const { data, error } = await cliente.rpc("buscar_cuentas", { p_texto: texto });
      if (error) fallo("buscar_cuentas", error);
      return data as CuentaEncontrada[];
    },

    async ver(id) {
      const { data, error } = await cliente.rpc("ver_cuenta", { p_id: id }).maybeSingle();
      if (error) fallo("ver_cuenta", error);
      if (!data) return null;
      // biome-ignore lint/suspicious/noExplicitAny: la base no genera tipos en este repo
      const c = data as any;
      return {
        id: c.id,
        nombre: c.nombre,
        correo: c.correo,
        rol: c.rol,
        estado: c.estado,
        creadaEn: c.creada_en,
        correoConfirmado: c.correo_confirmado,
        ultimaEntrada: c.ultima_entrada,
        postulaciones: c.postulaciones,
        empresa: c.empresa_id
          ? { id: c.empresa_id, nombre: c.empresa, puesto: c.puesto_en_equipo }
          : null,
        unicoDueno: c.unico_dueno,
      };
    },

    async historial(id) {
      const { data, error } = await cliente
        .from("auditoria")
        .select("id, ocurrio_en, detalle")
        .eq("accion", "cuenta.estado")
        .eq("recurso_id", id)
        .order("id", { ascending: false })
        .limit(50);
      if (error) fallo("historial_cuenta", error);
      return (data ?? []).map((a) => ({
        id: a.id,
        estado: a.detalle.estado,
        motivo: a.detalle.motivo ?? null,
        fecha: a.ocurrio_en,
      }));
    },

    async cambiarEstado(id, estado, motivo) {
      const { error } = await cliente.rpc("cambiar_estado_cuenta", {
        p_id: id,
        p_estado: estado,
        p_motivo: motivo,
      });
      if (error) fallo("cambiar_estado_cuenta", error);
    },

    async borrarFoto(id) {
      const { error } = await cliente.storage
        .from("fotos-candidatos")
        .remove([`${id}/foto.webp`, `${id}/foto.jpg`]);
      if (error) fallo("borrar_foto_de_cuenta");
    },

    async borrar(id, motivo) {
      const { error } = await cliente.rpc("borrar_cuenta", { p_id: id, p_motivo: motivo });
      if (error) fallo("borrar_cuenta", error);
    },
  };
}
