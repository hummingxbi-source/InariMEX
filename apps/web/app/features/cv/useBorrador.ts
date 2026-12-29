import { useCallback, useEffect, useRef, useState } from "react";
import {
  borrarBorrador,
  escribirBorrador,
  iguales,
  leerBorrador,
  limpiarBorradores,
  ponerValores,
  type Valores,
  valoresDe,
} from "./borrador";
import type { SinConexion } from "./guardarConBorrador";

/** Veces que se repasa el formulario: una casilla puede hacer que aparezcan otros campos. */
const REPASOS = 4;

/**
 * Copia el formulario al dispositivo mientras la persona escribe y lo recupera al volver (RF-92, D-192).
 * `clave` es `cuenta:formulario`. Con `seMandaSolo`, lo envía cuando regresa la conexión.
 */
export function useBorrador(
  clave: string,
  respuesta: object | { sinConexion: SinConexion } | undefined,
  puedeMandar = true,
) {
  const [formulario, setFormulario] = useState<HTMLFormElement | null>(null);
  const [recuperado, setRecuperado] = useState(false);
  /** Lo que traía el formulario antes de recuperar nada. */
  const inicial = useRef<{ de: HTMLFormElement; valores: Valores } | null>(null);
  const poniendo = useRef(false);

  const poner = useCallback((form: HTMLFormElement, valores: Valores, alTerminar?: () => void) => {
    poniendo.current = true;
    const repasar = (quedan: number) => {
      if (ponerValores(form, valores) && quedan > 0) setTimeout(() => repasar(quedan - 1));
      else {
        poniendo.current = false;
        alTerminar?.();
      }
    };
    repasar(REPASOS);
  }, []);

  useEffect(() => {
    if (!formulario) return;
    limpiarBorradores(clave.split(":")[0] ?? null);
    // En desarrollo React repite los efectos: solo cuenta la primera lectura de cada formulario.
    if (inicial.current?.de !== formulario)
      inicial.current = { de: formulario, valores: valoresDe(formulario) };
    const valores = leerBorrador(clave);
    if (!valores) return setRecuperado(false);
    if (iguales(valores, inicial.current.valores)) return borrarBorrador(clave);
    poner(formulario, valores);
    setRecuperado(true);
  }, [formulario, clave, poner]);

  const guardar = useCallback(() => {
    if (!formulario || poniendo.current) return;
    // Los campos que controla React se leen cuando ya terminó de cambiarlos.
    setTimeout(() => {
      if (!formulario.isConnected) return;
      const valores = valoresDe(formulario);
      if (iguales(valores, inicial.current?.valores ?? [])) borrarBorrador(clave);
      else escribirBorrador(clave, valores);
    });
  }, [formulario, clave]);

  const fallo = respuesta && "sinConexion" in respuesta ? respuesta.sinConexion : null;
  const sinConexion = fallo?.clave === clave ? fallo : null;
  const seMandaSolo = sinConexion?.seMandaSolo ?? false;
  useEffect(() => {
    if (!formulario || !seMandaSolo || !puedeMandar) return;
    const mandar = () => formulario.requestSubmit();
    window.addEventListener("online", mandar);
    return () => window.removeEventListener("online", mandar);
  }, [formulario, seMandaSolo, puedeMandar]);

  return {
    formulario,
    props: { ref: setFormulario, onInput: guardar, onChange: guardar },
    recuperado: recuperado && !respuesta,
    sinConexion,
    descartar: () => {
      if (formulario)
        poner(formulario, inicial.current?.valores ?? [], () => borrarBorrador(clave));
      setRecuperado(false);
    },
  };
}
