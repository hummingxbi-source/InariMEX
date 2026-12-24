import type { Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/** Los navegadores donde la persona ha entrado. Todo con su token. */
export type RepositorioDispositivos = {
  /** Lo anota; si es nuevo, la base le avisa a la persona. */
  registrar(huella: string, nombre: string): Promise<void>;
};

export function crearRepositorioDispositivos(sesion: Sesion, env: object): RepositorioDispositivos {
  const cliente = clienteDeUsuario(sesion, env);
  return {
    async registrar(huella, nombre) {
      const { error } = await cliente.rpc("registrar_dispositivo", {
        p_huella: huella,
        p_nombre: nombre,
      });
      if (error) throw new Error(`No se pudo registrar el dispositivo (${error.code})`);
    },
  };
}
