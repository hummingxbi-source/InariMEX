import { Logo } from "@inarimex/ui";
import { type ReactNode, useState } from "react";
import { Campana } from "../avisos/Campana";
import { BarraCandidato, MenuCandidato, type Pestana } from "../recorrido/BarraCandidato";
import "../recorrido/instalar";
import { Form, Link } from "react-router";
import { EsperaNavegacion } from "../recorrido/Esperas";
import { IconoSalir } from "../recorrido/iconos";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "../recorrido/PantallaDeCarga";
import { limpiarBorradores } from "./borrador";

/**
 * Marco de las pantallas del candidato: barra superior y contenido angosto, pensado para 360 px.
 * Con `pestana`, muestra las secciones principales: abajo en celular y arriba en computadora. Sin ella, es una
 * pantalla de tarea (el asistente de CV): solo el paso y su botón principal.
 */
export function MarcoCandidato({
  children,
  pestana,
  amplio = false,
  cabecera,
}: {
  children: ReactNode;
  pestana?: Pestana;
  /** Pantallas de tarea (CV): en computadora usan todo el ancho en dos columnas; en celular, igual. */
  amplio?: boolean;
  /** Reemplaza la barra de arriba (el Inicio trae la suya, con el saludo y el buscador). */
  cabecera?: ReactNode;
}) {
  const ancho = amplio ? "max-w-2xl lg:max-w-6xl lg:px-10" : "max-w-2xl";
  // Al abrir la app sale la pantalla de carga de inarimex.com y luego el contenido entra suave.
  const [conCarga] = useState(seMuestraPantallaDeCarga);
  return (
    <div className="min-h-dvh bg-paper">
      {/* Mientras llega la siguiente pantalla: barrita, luego la "a" y luego el zorro. */}
      <EsperaNavegacion />
      {conCarga && <PantallaDeCarga />}
      {cabecera ?? (
        <header className="border-b border-mist bg-paper-2 print:hidden">
          <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3 lg:max-w-6xl lg:px-10">
            <Link
              to="/candidato"
              aria-label="Ir a mi inicio"
              className="flex min-h-11 items-center"
            >
              <Logo />
            </Link>
            {pestana && <MenuCandidato actual={pestana} />}
            <div className="flex items-center">
              {pestana && <Campana />}
              <Form method="post" action="/salir" onSubmit={() => limpiarBorradores(null)}>
                <button
                  type="submit"
                  aria-label="Salir"
                  title="Salir"
                  className="flex size-11 items-center justify-center rounded-full text-sky-600 hover:bg-sky-100 hover:text-navy"
                >
                  <IconoSalir />
                </button>
              </Form>
            </div>
          </div>
        </header>
      )}
      <main
        className={`mx-auto flex flex-col gap-6 px-4 py-6 sm:py-10 ${ancho} ${pestana ? "pb-28 lg:pb-16" : ""} ${conCarga ? "entrada-tras-carga" : "entrada-pantalla"}`}
      >
        {children}
      </main>
      {pestana && <BarraCandidato actual={pestana} />}
    </div>
  );
}
