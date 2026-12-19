import { useEffect, useState } from "react";

// "Mensaje nuevo" (RF-36): un mensaje de la empresa que el candidato todavía no abre.
// MIENTRAS TANTO: lo que ya vio se guarda en este celular (localStorage), no en la base. Si abre
// la app en otro aparato, el aviso vuelve a salir una vez. PENDIENTE: guardarlo en la base
// (columna de "leído" en las postulaciones, de C) para que sea igual en todos sus aparatos.

const VISTOS = "inarimex.mensajes-vistos";
const CONOCIDOS = "inarimex.mensajes-conocidos";
const EVENTO = "inarimex:mensajes";

export type MensajeConocido = { postulacionId: string; fecha: string };
type Mapa = Record<string, string>;

function leer(llave: string): Mapa {
  try {
    const valor = JSON.parse(window.localStorage.getItem(llave) ?? "{}");
    return valor && typeof valor === "object" ? (valor as Mapa) : {};
  } catch {
    return {};
  }
}

function escribir(llave: string, mapa: Mapa) {
  try {
    window.localStorage.setItem(llave, JSON.stringify(mapa));
  } catch {
    // Sin almacenamiento (modo privado): el aviso sale cada vez; no pasa nada más.
  }
}

/** Ids de las postulaciones con un mensaje que no ha abierto. */
function sinAbrir(mensajes: MensajeConocido[]): Set<string> {
  const vistos = leer(VISTOS);
  return new Set(
    mensajes
      .filter((m) => {
        const visto = vistos[m.postulacionId];
        return !visto || visto < m.fecha;
      })
      .map((m) => m.postulacionId),
  );
}

/** Al abrir la postulación, su mensaje deja de ser nuevo. */
export function marcarVisto(postulacionId: string, fecha: string) {
  const vistos = leer(VISTOS);
  const antes = vistos[postulacionId];
  if (antes && antes >= fecha) return;
  escribir(VISTOS, { ...vistos, [postulacionId]: fecha });
  window.dispatchEvent(new Event(EVENTO));
}

/**
 * Las postulaciones con mensaje nuevo, de las que esta pantalla conoce. También las recuerda para
 * que la barra de abajo pueda poner el puntito en cualquier pantalla. Vacío al pintar en el
 * servidor: el aviso aparece al cargar, nunca al revés.
 */
export function useMensajesNuevos(mensajes: MensajeConocido[]): Set<string> {
  const [nuevos, setNuevos] = useState<Set<string>>(() => new Set());
  const firma = mensajes.map((m) => `${m.postulacionId}@${m.fecha}`).join("|");
  // biome-ignore lint/correctness/useExhaustiveDependencies: la firma resume la lista
  useEffect(() => {
    const conocidos = Object.fromEntries(mensajes.map((m) => [m.postulacionId, m.fecha]));
    escribir(CONOCIDOS, conocidos);
    const actualizar = () => setNuevos(sinAbrir(mensajes));
    actualizar();
    window.addEventListener(EVENTO, actualizar);
    window.dispatchEvent(new Event(EVENTO));
    return () => window.removeEventListener(EVENTO, actualizar);
  }, [firma]);
  return nuevos;
}

/** Para el puntito rojo de la pestaña "Postulaciones": cuántos mensajes nuevos hay. */
export function useCuantosMensajesNuevos(): number {
  const [cuantos, setCuantos] = useState(0);
  useEffect(() => {
    const actualizar = () => {
      const conocidos = leer(CONOCIDOS);
      const lista = Object.entries(conocidos).map(([postulacionId, fecha]) => ({
        postulacionId,
        fecha,
      }));
      setCuantos(sinAbrir(lista).size);
    };
    actualizar();
    window.addEventListener(EVENTO, actualizar);
    window.addEventListener("storage", actualizar);
    return () => {
      window.removeEventListener(EVENTO, actualizar);
      window.removeEventListener("storage", actualizar);
    };
  }, []);
  return cuantos;
}
