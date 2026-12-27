import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

export type SesionAbierta = {
  id: string;
  /** Null si se abrió antes de que los registráramos (D-123). */
  nombre: string | null;
  visto_en: string;
  actual: boolean;
};

/** Los navegadores donde la persona ha entrado. Todo con su token. */
export type RepositorioDispositivos = {
  /** Lo anota; si es nuevo, la base le avisa a la persona. */
  registrar(huella: string, nombre: string): Promise<void>;
  abiertas(): Promise<SesionAbierta[]>;
  /** Cierra esa, o todas menos la actual. Devuelve cuántas cerró. */
  cerrar(id: string | null): Promise<number>;
};

export function crearRepositorioDispositivos(sesion: Sesion, env: object): RepositorioDispositivos {
  const cliente = clienteDeUsuario(sesion, env);
  const llamar = async (rpc: string, args = {}) => {
    const { data, error } = await cliente.rpc(rpc, args);
    if (error) throw new Error(`Falló ${rpc} (${error.code})`);
    return data as unknown;
  };
  return {
    async registrar(huella, nombre) {
      await llamar("registrar_dispositivo", { p_huella: huella, p_nombre: nombre });
    },
    abiertas: async () => (await llamar("mis_sesiones")) as SesionAbierta[],
    cerrar: async (id) => (await llamar("cerrar_mis_sesiones", id ? { p_id: id } : {})) as number,
  };
}
