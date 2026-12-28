import type { CategoriaAvisos, FrecuenciaAvisos } from "@inarimex/esquemas";
import { NoAutenticado, Prohibido, type Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

export type Preferencia = {
  categoria: CategoriaAvisos;
  frecuencia: FrecuenciaAvisos;
};

export type RepositorioPreferencias = {
  /** Las que le tocan a la cuenta. Vacía si ya no existe o le falta el segundo factor. */
  mias(): Promise<Preferencia[]>;
  guardar(preferencia: Preferencia): Promise<void>;
};

export function crearRepositorioPreferencias(sesion: Sesion, env: object): RepositorioPreferencias {
  const cliente = clienteDeUsuario(sesion, env);
  function revisar(funcion: string, error: { code: string } | null) {
    if (!error) return;
    if (error.code === "PGRST301" || error.code === "PGRST303") throw new NoAutenticado();
    if (error.code === "42501") throw new Prohibido();
    throw new Error(`Falló ${funcion}: ${error.code}`);
  }
  return {
    async mias() {
      const { data, error } = await cliente.rpc("mis_preferencias_avisos");
      revisar("mis_preferencias_avisos", error);
      return (data as Preferencia[] | null) ?? [];
    },
    async guardar({ categoria, frecuencia }) {
      const { error } = await cliente.rpc("guardar_preferencia_avisos", {
        p_categoria: categoria,
        p_frecuencia: frecuencia,
      });
      revisar("guardar_preferencia_avisos", error);
    },
  };
}
