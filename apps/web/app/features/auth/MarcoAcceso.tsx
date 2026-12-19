import { Logo } from "@inarimex/ui";
import type { ReactNode } from "react";
import { Estrellas, PaisajeVolcanes } from "../recorrido/Paisaje";
import { Zorro } from "../recorrido/Zorro";

const cifras = [
  ["3", "sectores para empezar"],
  ["141", "alcaldías y municipios"],
  ["1 clic", "para postularte"],
] as const;

/** Marco de las pantallas de acceso: panel de marca a la izquierda en escritorio, formulario a la derecha. */
export function MarcoAcceso({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-16 lg:flex">
        {/* Volcanes de noche de inarimex.com con el zorro parado en el pasto (D-035). */}
        <Estrellas />
        <PaisajeVolcanes className="h-[42%] object-[70%_0%]" />
        <Zorro
          moverCola
          className="pointer-events-none absolute right-[14%] bottom-[7%] w-40 xl:w-48"
        />
        <Logo fondo="oscuro" className="relative text-3xl" />
        <div className="relative flex flex-col gap-6 pb-[18vh]">
          <p className="max-w-xl text-4xl font-semibold text-paper">
            Cada talento tiene <span className="text-orange">su lugar.</span>
          </p>
          <p className="max-w-lg text-lg text-sky-200">
            Tu CV, las vacantes, los avisos y la entrevista en un solo lugar. Salud, restaurantes y
            escuelas en CDMX y Estado de México.
          </p>
          <dl className="flex gap-12">
            {cifras.map(([cifra, texto]) => (
              <div key={texto} className="flex flex-col-reverse gap-1">
                <dt className="text-sm text-sky-200">{texto}</dt>
                <dd className="text-2xl font-semibold text-paper tabular-nums">{cifra}</dd>
              </div>
            ))}
          </dl>
        </div>
        <span />
      </aside>
      <main className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto flex w-full max-w-md flex-col gap-8">
          <Logo className="lg:hidden" />
          {children}
        </div>
      </main>
    </div>
  );
}
