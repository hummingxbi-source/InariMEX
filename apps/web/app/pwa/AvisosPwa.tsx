import { Aviso, Boton } from "@inarimex/ui";
import { useState } from "react";
import { useEnLinea } from "./useEnLinea";
import { useServiceWorker } from "./useServiceWorker";

/**
 * Avisos de la PWA abajo de la pantalla: sin conexión (RF-92) y versión nueva (RF-93).
 * No usan el botón principal: ese es de cada pantalla.
 */
export function AvisosPwa() {
  const enLinea = useEnLinea();
  const { hayVersionNueva, actualizar } = useServiceWorker();
  const [despues, setDespues] = useState(false);
  const mostrarVersion = hayVersionNueva && !despues;

  if (enLinea && !mostrarVersion) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {!enLinea && (
        <Aviso
          tono="atencion"
          titulo="Sin conexión"
          className="pointer-events-auto w-full max-w-md"
        >
          Revisa tu internet. Cuando vuelva la señal, sigue donde te quedaste.
        </Aviso>
      )}
      {mostrarVersion && (
        <Aviso
          tono="info"
          titulo="Hay una versión nueva"
          className="pointer-events-auto w-full max-w-md"
        >
          <div className="mt-2 flex flex-wrap gap-2">
            <Boton variante="secundario" onClick={actualizar}>
              Actualizar
            </Boton>
            <Boton variante="texto" onClick={() => setDespues(true)}>
              Ahora no
            </Boton>
          </div>
        </Aviso>
      )}
    </div>
  );
}
