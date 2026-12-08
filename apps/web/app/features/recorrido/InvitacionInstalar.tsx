import { Boton, Tarjeta } from "@inarimex/ui";
import { useEffect, useState } from "react";
import { IconoCompartir, IconoMas } from "./iconos";
import {
  alCambiar,
  descartada,
  descartar,
  type FormaDeInstalar,
  formaDeInstalar,
  instalar,
} from "./instalar";
import { Zorro } from "./Zorro";

/**
 * Invitación a instalar InariMex (RF-91), después de un logro. En Android y escritorio, botón
 * propio "Instalar InariMex"; en iPhone, los pasos (Compartir → Agregar a inicio). Se puede
 * descartar y no vuelve a salir. Si ya está instalada, no se muestra.
 */
export function InvitacionInstalar() {
  const [forma, setForma] = useState<FormaDeInstalar>("ninguna");
  const [oculta, setOculta] = useState(true);

  useEffect(() => {
    const revisar = () => setForma(formaDeInstalar());
    revisar();
    setOculta(descartada());
    return alCambiar(revisar);
  }, []);

  if (oculta || forma === "ninguna" || forma === "instalada") return null;

  return (
    <Tarjeta className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Zorro className="w-12 shrink-0" />
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-navy">Tenla en tu celular</h2>
          <p className="text-ink-soft">
            Instala InariMex como una app, sin tienda y sin ocupar espacio. Te avisamos de vacantes
            nuevas y ves tus postulaciones en un toque.
          </p>
        </div>
      </div>

      {forma === "iphone" ? (
        <ol className="flex flex-col gap-3 rounded-campo bg-sky-100 p-4 text-navy">
          <li className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-paper-2 font-semibold">
              1
            </span>
            <span className="flex flex-wrap items-center gap-1">
              Toca <IconoCompartir width={20} height={20} className="inline" />
              <strong>Compartir</strong> en Safari
            </span>
          </li>
          <li className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-paper-2 font-semibold">
              2
            </span>
            <span className="flex flex-wrap items-center gap-1">
              Elige <IconoMas width={20} height={20} className="inline" />
              <strong>Agregar a inicio</strong>
            </span>
          </li>
        </ol>
      ) : (
        <Boton variante="secundario" onClick={() => void instalar()}>
          Instalar InariMex
        </Boton>
      )}

      <Boton
        variante="texto"
        className="self-start px-0"
        onClick={() => {
          descartar();
          setOculta(true);
        }}
      >
        Ahora no
      </Boton>
    </Tarjeta>
  );
}
