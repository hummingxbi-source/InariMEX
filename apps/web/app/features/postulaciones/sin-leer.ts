import { useEffect, useState } from "react";

// Cuántos mensajes de empresas faltan por leer, para la pestaña "Postulaciones" (RF-115). Lo lleva la
// base: sale igual en todos sus aparatos.

const EVENTO = "inarimex:mensajes";

/** Al abrir un hilo sus mensajes quedan leídos: se vuelve a contar. */
export function mensajesLeidos() {
  window.dispatchEvent(new Event(EVENTO));
}

/** La barra de abajo y el menú de arriba están las dos en la página: comparten la consulta. */
let enCurso: Promise<number> | null = null;
function consultar() {
  enCurso ??= fetch("/candidato/mensajes/sin-leer")
    .then(async (r) => ((await r.json()) as { cuantos: number }).cuantos)
    .finally(() => {
      enCurso = null;
    });
  return enCurso;
}

export function useMensajesSinLeer(): number {
  const [cuantos, setCuantos] = useState(0);
  useEffect(() => {
    let vigente = true;
    async function contar() {
      try {
        const n = await consultar();
        if (vigente && Number.isInteger(n)) setCuantos(n);
      } catch {
        // Sin conexión: se queda como estaba.
      }
    }
    contar();
    window.addEventListener(EVENTO, contar);
    return () => {
      vigente = false;
      window.removeEventListener(EVENTO, contar);
    };
  }, []);
  return cuantos;
}
