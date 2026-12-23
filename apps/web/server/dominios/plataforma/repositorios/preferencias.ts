import type { FrecuenciaAvisos } from "@inarimex/esquemas";
import { NoAutenticado, Prohibido, type Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

/**
 * `postulaciones`: cambios en las mías (candidato). `postulantes`: quién llegó (empresa).
 * `administracion`: qué hay por revisar en el panel.
 */
export type Preferencia = {
  categoria: "postulaciones" | "postulantes" | "administracion";
  frecuencia: FrecuenciaAvisos;
};

export type RepositorioPreferencias = {
  /** `null` si a la cuenta no le toca ninguna. */
  mia(): Promise<Preferencia | null>;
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
    async mia() {
      const { data, error } = await cliente.rpc("mis_preferencias_avisos");
      revisar("mis_preferencias_avisos", error);
      return (data as Preferencia[] | null)?.[0] ?? null;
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
