import { clienteDeServicio } from "../../../nucleo/supabase/servicio";

/** El archivo que enlaza la página de datos abiertos del SAT. */
const ARCHIVO =
  "https://wu1agsprosta001.blob.core.windows.net/agsc-publicaciones/Datos_abiertos/Documents_AGAFF/Listado_completo_69-B.csv";
/** Pesa 5 MB y el SAT tarda cerca de medio minuto en mandarlo. */
const ESPERA_MS = 180_000;

export type ListaDescargada = { bytes: ArrayBuffer; etag: string | null };

export type RepositorioLista69b = {
  /** La versión guardada, o null si no hay. */
  version(): Promise<string | null>;
  /** Null si sigue siendo la versión que ya tenemos. */
  descargar(version: string | null): Promise<ListaDescargada | null>;
  sinCambios(): Promise<void>;
  guardar(lista: {
    etag: string | null;
    corte: string | null;
    presuntos: string[];
    definitivos: string[];
  }): Promise<number>;
};

/**
 * Lista 69-B del SAT. Usa la llave de servicio porque la carga una tarea programada, sin sesión, y
 * solo llama a tres funciones de la base. REQUIERE APROBACIÓN DE C (AGENTS.md, regla 4).
 */
export function crearRepositorioLista69b(env: object): RepositorioLista69b {
  const cliente = clienteDeServicio(env);
  async function llamar(funcion: string, argumentos: object = {}): Promise<unknown> {
    const { data, error } = await cliente.rpc(funcion, argumentos);
    if (error) throw new Error(`Falló ${funcion}: ${error.hint ?? error.code}`);
    return data;
  }
  return {
    version: async () => (await llamar("version_lista_69b")) as string | null,
    async descargar(version) {
      const respuesta = await fetch(ARCHIVO, {
        headers: version ? { "If-None-Match": version } : {},
        signal: AbortSignal.timeout(ESPERA_MS),
      });
      if (respuesta.status === 304) return null;
      if (!respuesta.ok) throw new Error(`El SAT respondió ${respuesta.status}`);
      return { bytes: await respuesta.arrayBuffer(), etag: respuesta.headers.get("ETag") };
    },
    sinCambios: async () => {
      await llamar("lista_69b_sin_cambios");
    },
    guardar: async ({ etag, corte, presuntos, definitivos }) =>
      (await llamar("guardar_lista_69b", {
        p_etag: etag,
        p_corte: corte,
        p_presuntos: presuntos,
        p_definitivos: definitivos,
      })) as number,
  };
}
