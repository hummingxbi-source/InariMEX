import { data } from "react-router";
import { borrarBorrador } from "./borrador";

/** Campo oculto con la clave del borrador. El servidor no lo usa. */
export const CAMPO_BORRADOR = "borrador";

export type SinConexion = {
  clave: string;
  /** No había red al enviar, así que nada llegó al servidor y se puede mandar solo al volver. */
  seMandaSolo: boolean;
};

/**
 * `clientAction` de los pasos del CV: si se va la señal al guardar, la pantalla se queda como está, con
 * lo escrito, en vez de la pantalla de error. Al guardar bien, borra el borrador (D-192).
 */
export async function guardarConBorrador<T>(request: Request, enviar: () => Promise<T>) {
  const clave = (await request.clone().formData()).get(CAMPO_BORRADOR);
  const habiaRed = navigator.onLine;
  try {
    return await enviar();
  } catch (error) {
    if (typeof clave !== "string") throw error;
    // Guardar bien siempre lleva a otra parte del CV. A /entrar llega si se cerró la sesión: ahí el
    // borrador se queda para cuando regrese.
    if (error instanceof Response) {
      if (error.headers.get("Location")?.startsWith("/candidato/cv/")) borrarBorrador(clave);
      throw error;
    }
    // `fetch` falla con TypeError cuando no hay conexión.
    if (!(error instanceof TypeError)) throw error;
    const sinConexion: SinConexion = { clave, seMandaSolo: !habiaRed };
    // Con un estado de error, React Router no vuelve a pedir los datos de la pantalla.
    return data({ sinConexion, error: undefined, campos: undefined }, { status: 503 });
  }
}
