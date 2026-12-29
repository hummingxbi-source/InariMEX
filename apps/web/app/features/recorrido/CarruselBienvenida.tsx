import { clasesBoton, unir } from "@inarimex/ui";
import { type PointerEvent, type ReactNode, useRef, useState } from "react";
import { Link } from "react-router";
import { IconoCv, IconoLista, IconoMaletin } from "./iconos";
import { Zorro } from "./Zorro";

type Tarjeta = { titulo: string; texto: string; icono?: ReactNode };

/**
 * Bienvenida del primer inicio (CV en 0%), como un carrusel: el zorro saluda y explica en tres
 * tarjetas qué sigue. Se avanza con la flecha o deslizando. La última tarjeta trae el único
 * botón principal: "Empezar mi CV".
 */
export function CarruselBienvenida({ primerNombre }: { primerNombre: string | undefined }) {
  const tarjetas: [Tarjeta, ...Tarjeta[]] = [
    {
      titulo: primerNombre ? `¡Hola, ${primerNombre}! Qué gusto verte` : "¡Hola! Qué gusto verte",
      texto: "Soy tu guía en InariMex. Te acompaño paso a paso hasta tu siguiente trabajo. ¿Vamos?",
    },
    {
      titulo: "Primero, arma tu CV",
      texto: "Son 5 pasos cortos, unos 5 minutos. Todo se guarda solo, aunque se te vaya la señal.",
      icono: <IconoCv width={36} height={36} />,
    },
    {
      titulo: "Te muestro vacantes para ti",
      texto: "De tu sector y cerca de donde vives, ordenadas por qué tan bien van contigo.",
      icono: <IconoMaletin width={36} height={36} />,
    },
    {
      titulo: "Te postulas en un clic",
      texto: "Con tu CV listo, sin volver a llenar nada. Y te aviso por correo cómo va tu proceso.",
      icono: <IconoLista width={36} height={36} />,
    },
  ];

  const [actual, setActual] = useState(0);
  const inicioDedo = useRef<number | null>(null);
  const ultima = actual === tarjetas.length - 1;
  const ir = (i: number) => setActual(Math.max(0, Math.min(tarjetas.length - 1, i)));

  const alSoltar = (evento: PointerEvent<HTMLDivElement>) => {
    if (inicioDedo.current === null) return;
    const delta = evento.clientX - inicioDedo.current;
    inicioDedo.current = null;
    if (Math.abs(delta) > 40) ir(actual + (delta < 0 ? 1 : -1));
  };

  const tarjeta: Tarjeta = tarjetas[actual] ?? tarjetas[0];

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Bienvenida"
      className="flex flex-col gap-5"
    >
      <h1 className="sr-only">Te damos la bienvenida a InariMex</h1>
      <div
        className="flex min-h-[max(26rem,calc(100dvh_-_16.5rem))] touch-pan-y flex-col items-center justify-between gap-6 rounded-tarjeta bg-navy-900 px-6 pt-8 pb-6 text-center select-none"
        onPointerDown={(e) => {
          inicioDedo.current = e.clientX;
        }}
        onPointerUp={alSoltar}
        onPointerCancel={() => {
          inicioDedo.current = null;
        }}
      >
        {/* La tarjeta se monta de nuevo al cambiar: entra con una transición suave. */}
        <div
          key={actual}
          aria-live="polite"
          className="flex flex-1 flex-col items-center justify-center gap-5 transition duration-300 ease-out starting:translate-x-6 starting:opacity-0 motion-reduce:transition-none"
        >
          {actual === 0 ? (
            <Zorro className="w-40" />
          ) : (
            <div className="flex items-end gap-2">
              <Zorro className="w-20" />
              <span className="mb-2 flex size-20 items-center justify-center rounded-full bg-orange text-navy-900">
                {tarjeta.icono}
              </span>
            </div>
          )}
          <div className="relative rounded-tarjeta bg-paper-2 px-5 py-4 text-left">
            {/* Pico del globo de diálogo, apuntando al zorro. */}
            <span
              aria-hidden="true"
              className="absolute -top-2 left-1/2 size-4 -translate-x-1/2 rotate-45 rounded-[3px] bg-paper-2"
            />
            <p className="relative text-2xl font-semibold text-navy">{tarjeta.titulo}</p>
            <p className="relative mt-2 text-lg text-ink-soft">{tarjeta.texto}</p>
          </div>
        </div>

        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={() => ir(actual - 1)}
            disabled={actual === 0}
            aria-label="Anterior"
            className="flex size-11 items-center justify-center rounded-full text-paper hover:bg-navy-deep disabled:invisible"
          >
            <span aria-hidden="true" className="text-2xl">
              ←
            </span>
          </button>
          <div className="flex gap-2" aria-hidden="true">
            {tarjetas.map((t, i) => (
              <span
                key={t.titulo}
                className={unir(
                  "h-2 rounded-full transition-all duration-300",
                  i === actual ? "w-6 bg-orange" : "w-2 bg-navy-700",
                )}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => ir(actual + 1)}
            disabled={ultima}
            aria-label="Siguiente"
            className="flex size-11 items-center justify-center rounded-full bg-orange text-navy-900 hover:bg-orange-300 disabled:invisible"
          >
            <span aria-hidden="true" className="text-2xl">
              →
            </span>
          </button>
        </div>
      </div>

      <p className="sr-only">
        Tarjeta {actual + 1} de {tarjetas.length}
      </p>

      {ultima ? (
        <Link to="/candidato/cv/datos" className={clasesBoton("principal", true)}>
          Empezar mi CV
        </Link>
      ) : (
        <Link
          to="/candidato/cv/datos"
          className="inline-flex min-h-11 items-center self-center text-sky-600 underline-offset-4 hover:underline"
        >
          Saltar y empezar mi CV
        </Link>
      )}
    </section>
  );
}
