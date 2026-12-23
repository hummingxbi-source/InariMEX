import { Aviso, Boton, IconoAlerta } from "@inarimex/ui";
import { useState } from "react";
import { useEnLinea } from "./useEnLinea";
import { useServiceWorker } from "./useServiceWorker";

/**
 * Avisos de la PWA arriba de la pantalla: sin conexión (RF-92) y versión nueva (RF-93). Van antes
 * del contenido y ocupan su propio lugar: abajo están el botón principal y las pestañas, y un aviso
 * fijo los tapaba (D-099). No usan el botón principal: ese es de cada pantalla.
 */
export function AvisosPwa() {
  const enLinea = useEnLinea();
  const { hayVersionNueva, actualizar } = useServiceWorker();
  const [despues, setDespues] = useState(false);

  return (
    <>
      {/* Se queda a la vista al bajar. En computadora mide un renglón: cabe en el espacio que dejan
          arriba los paneles fijos (lg:top-8). El contenedor siempre existe para que el lector de
          pantalla anuncie el cambio. */}
      <div role="status" className="sticky top-0 z-50 print:hidden">
        {!enLinea && (
          <div className="flex justify-center gap-2 border-b-2 border-orange bg-paper-2 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 text-sm text-navy lg:h-8 lg:items-center lg:py-0">
            <IconoAlerta tamano={18} className="mt-px shrink-0 text-orange-texto lg:mt-0" />
            <p>
              <strong className="font-semibold">Sin conexión.</strong> Revisa tu internet. Cuando
              vuelva la señal, sigue donde te quedaste.
            </p>
          </div>
        )}
      </div>
      {hayVersionNueva && !despues && (
        <div className="flex justify-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 print:hidden">
          <Aviso tono="info" titulo="Hay una versión nueva" className="w-full max-w-md">
            <div className="mt-2 flex flex-wrap gap-2">
              <Boton variante="secundario" onClick={actualizar}>
                Actualizar
              </Boton>
              <Boton variante="texto" onClick={() => setDespues(true)}>
                Ahora no
              </Boton>
            </div>
          </Aviso>
        </div>
      )}
    </>
  );
}
