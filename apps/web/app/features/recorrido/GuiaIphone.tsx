import { Boton, unir } from "@inarimex/ui";
import { type ReactNode, useState } from "react";

type PasoGuia = { texto: ReactNode; imagen: string; ancho: number; alto: number; alt: string };

// Capturas de Safari en iPhone (iOS 26), sin datos de nadie: el enlace dice inarimex.com y se
// quitaron los contactos. Viven en public/instalar.
export const PASOS_IPHONE: PasoGuia[] = [
  {
    texto: (
      <>
        En Safari, toca el botón <strong>☰</strong> de la barra de abajo.
      </>
    ),
    imagen: "/instalar/iphone-1.webp",
    ancho: 640,
    alto: 102,
    alt: "Barra de Safari con el botón de menú marcado",
  },
  {
    texto: (
      <>
        Elige <strong>Compartir</strong>.
      </>
    ),
    imagen: "/instalar/iphone-2.webp",
    ancho: 640,
    alto: 699,
    alt: "Menú de Safari con Compartir marcado",
  },
  {
    texto: (
      <>
        Toca <strong>Ver más</strong>.
      </>
    ),
    imagen: "/instalar/iphone-3.webp",
    ancho: 640,
    alto: 193,
    alt: "Opciones de compartir con Ver más marcado",
  },
  {
    texto: (
      <>
        Elige <strong>Agregar a Inicio</strong>.
      </>
    ),
    imagen: "/instalar/iphone-4.webp",
    ancho: 640,
    alto: 404,
    alt: "Lista de opciones con Agregar a Inicio marcado",
  },
  {
    texto: (
      <>
        Deja encendido <strong>Abrir como app web</strong> y toca <strong>Agregar</strong>.
      </>
    ),
    imagen: "/instalar/iphone-5.webp",
    ancho: 640,
    alto: 443,
    alt: "Ventana Agregar a Inicio con el botón Agregar marcado",
  },
  {
    texto: <>¡Listo! InariMex queda en tu pantalla de inicio, como cualquier app.</>,
    imagen: "/instalar/iphone-6.webp",
    ancho: 640,
    alto: 347,
    alt: "Ícono de InariMex en la pantalla de inicio",
  },
];

/** Guía con capturas, un paso a la vez, para agregar InariMex a la pantalla de inicio. */
export function GuiaIphone({ alTerminar }: { alTerminar?: () => void }) {
  const [actual, setActual] = useState(0);
  const total = PASOS_IPHONE.length;
  const paso = PASOS_IPHONE[actual] ?? PASOS_IPHONE[0];
  if (!paso) return null;

  return (
    <section aria-label="Cómo instalar en iPhone" className="flex flex-col gap-3">
      <div
        key={actual}
        aria-live="polite"
        className="flex flex-col gap-3 transition duration-300 ease-out starting:translate-x-4 starting:opacity-0 motion-reduce:transition-none"
      >
        <p className="flex items-start gap-3 text-navy">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-orange font-semibold text-navy-900">
            {actual + 1}
          </span>
          <span className="pt-1">{paso.texto}</span>
        </p>
        <img
          src={paso.imagen}
          width={paso.ancho}
          height={paso.alto}
          alt={paso.alt}
          className="mx-auto h-auto max-h-72 w-auto max-w-full rounded-campo border border-line"
        />
      </div>
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => setActual(actual - 1)}
          disabled={actual === 0}
          className="min-h-11 px-2 font-semibold text-navy disabled:invisible"
        >
          ← Anterior
        </button>
        <span className="text-sm text-ink-muted">
          Paso {actual + 1} de {total}
        </span>
        <button
          type="button"
          onClick={() => setActual(actual + 1)}
          disabled={actual === total - 1}
          className={unir(
            "min-h-11 rounded-full border-2 border-navy px-4 font-semibold text-navy hover:bg-paper-2",
            "disabled:invisible",
          )}
        >
          Siguiente →
        </button>
      </div>
      {actual === total - 1 && alTerminar && (
        <Boton variante="secundario" onClick={alTerminar}>
          Ya la agregué
        </Boton>
      )}
      <p className="text-sm text-ink-muted">
        ¿Tu Safari tiene el botón <strong>Compartir</strong> abajo? Tócalo y empieza en el paso 4.
      </p>
    </section>
  );
}
