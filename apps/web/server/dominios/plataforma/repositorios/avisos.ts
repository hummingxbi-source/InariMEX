import { NoAutenticado, type Sesion } from "../../../nucleo";
import { clienteDeUsuario } from "../../../nucleo/supabase/usuario";

export type AvisoGuardado = {
  id: string;
  tipo: string;
  datos: unknown;
  creado_en: string;
  leido_en: string | null;
};

/** RLS entrega y marca solo los de quien tiene la sesión. */
export type RepositorioAvisos = {
  ultimos(limite: number): Promise<AvisoGuardado[]>;
  sinLeer(): Promise<number>;
  marcarLeidos(hasta: string): Promise<void>;
};

export function crearRepositorioAvisos(sesion: Sesion, env: object): RepositorioAvisos {
  const cliente = clienteDeUsuario(sesion, env);
  function revisar(accion: string, error: { code: string } | null) {
    if (!error) return;
    if (error.code === "PGRST301" || error.code === "PGRST303") throw new NoAutenticado();
    throw new Error(`No se pudo ${accion}: ${error.code}`);
  }
  return {
    async ultimos(limite) {
      const { data, error } = await cliente
        .from("avisos")
        .select("id, tipo, datos, creado_en, leido_en")
        .order("creado_en", { ascending: false })
        .limit(limite);
      revisar("leer los avisos", error);
      return (data ?? []) as AvisoGuardado[];
    },
    async sinLeer() {
      const { data, error } = await cliente
        .from("avisos")
        .select("id")
        .is("leido_en", null)
        .limit(10);
      revisar("contar los avisos", error);
      return data?.length ?? 0;
    },
    async marcarLeidos(hasta) {
      const { error } = await cliente
        .from("avisos")
        .update({ leido_en: new Date().toISOString() })
        .is("leido_en", null)
        .lte("creado_en", hasta);
      revisar("marcar los avisos", error);
    },
  };
}
