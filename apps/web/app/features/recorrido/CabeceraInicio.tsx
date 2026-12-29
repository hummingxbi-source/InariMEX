import { Logo } from "@inarimex/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Campana } from "../avisos/Campana";
import { MenuCandidato } from "./BarraCandidato";
import { Estrellas, PaisajeVolcanes } from "./Paisaje";
import { Zorro } from "./Zorro";

/**
 * Cabecera del Inicio del candidato (D-036): la noche con volcanes de inarimex.com, el saludo y lo
 * que más se usa (buscar). El zorro se sienta en la orilla de lo que va abajo del saludo.
 * Salir no va aquí: está en Mi CV, donde se llega con la foto.
 */
export function CabeceraInicio({
  titulo,
  detalle,
  nombre,
  tieneFoto,
  children,
}: {
  titulo: string;
  detalle: string;
  nombre: string | null;
  tieneFoto: boolean;
  children: ReactNode;
}) {
  return (
    <header className="relative isolate overflow-hidden bg-navy-900 pt-[env(safe-area-inset-top)] text-paper-2">
      <div className="absolute inset-0 -z-10">
        <Estrellas />
        <PaisajeVolcanes className="h-32 object-top sm:top-[calc(100%-9rem)] sm:bottom-auto sm:h-auto apaisado:top-auto apaisado:bottom-0 apaisado:h-20" />
      </div>
      <div className="mx-auto max-w-2xl px-4 pb-5 sm:pb-32 apaisado:pb-5 lg:max-w-6xl lg:px-10">
        <div className="flex items-center justify-between py-2.5">
          <Link to="/candidato" aria-label="Ir a mi inicio" className="flex min-h-11 items-center">
            <Logo fondo="oscuro" />
          </Link>
          <MenuCandidato actual="inicio" fondo="oscuro" />
          <div className="flex items-center gap-1.5">
            <Campana fondo="oscuro" />
            <Link
              to="/candidato/cv"
              // La letra que se ve va en el nombre: así también se puede pedir con la voz (WCAG 2.5.3).
              aria-label={nombre ? `Mi CV, ${nombre}` : "Yo, mi CV"}
              className="-mr-0.5 flex size-11 items-center justify-center rounded-full border-2 border-sky-500 bg-navy-700 font-semibold text-paper-2"
            >
              {tieneFoto ? (
                <img
                  src="/candidato/cv/foto"
                  alt=""
                  className="size-full rounded-full object-cover"
                />
              ) : (
                <span aria-hidden="true">{nombre?.slice(0, 1).toUpperCase() ?? "Yo"}</span>
              )}
            </Link>
          </div>
        </div>
        <div className="lg:mt-12 lg:grid lg:grid-cols-2 lg:items-start lg:gap-12 apaisado:mt-4 apaisado:grid apaisado:grid-cols-2 apaisado:gap-6">
          <h1 className="mt-2 mb-4 pr-18 text-2xl font-semibold tracking-tight text-balance lg:m-0 lg:pr-0 lg:text-3xl">
            {titulo} <span className="block text-orange">{detalle}</span>
          </h1>
          <div className="relative">
            <Zorro className="absolute right-3 bottom-full w-13 lg:right-16 apaisado:right-16 translate-y-[3px]" />
            {children}
          </div>
        </div>
      </div>
    </header>
  );
}
