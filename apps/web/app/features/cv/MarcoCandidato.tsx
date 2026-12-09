import { Logo } from "@inarimex/ui";
import { type ReactNode, useState } from "react";
import { BarraCandidato, type Pestana } from "../recorrido/BarraCandidato";
import "../recorrido/instalar";
import { Form, Link } from "react-router";
import { EsperaNavegacion } from "../recorrido/Esperas";
import { IconoSalir } from "../recorrido/iconos";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "../recorrido/PantallaDeCarga";

/**
 * Marco de las pantallas del candidato: barra superior y contenido angosto, pensado para 360 px.
 * Con `pestana`, muestra la barra de pestañas de abajo (secciones principales). Sin ella, es una
 * pantalla de tarea (el asistente de CV): solo el paso y su botón principal.
 */
export function MarcoCandidato({ children, pestana }: { children: ReactNode; pestana?: Pestana }) {
  // Al abrir la app sale la pantalla de carga de inarimex.com y luego el contenido entra suave.
  const [conCarga] = useState(seMuestraPantallaDeCarga);
  return (
    <div className="min-h-dvh bg-paper">
      {/* Mientras llega la siguiente pantalla: barrita, luego la "a" y luego el zorro. */}
      <EsperaNavegacion />
      {conCarga && <PantallaDeCarga />}
      <header className="border-b border-mist bg-paper-2">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to="/candidato" aria-label="Ir a mi inicio">
            <Logo />
          </Link>
          <Form method="post" action="/salir">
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
      </header>
      <main
        className={`mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6 sm:py-10 ${pestana ? "pb-28" : ""} ${conCarga ? "entrada-tras-carga" : "entrada-pantalla"}`}
      >
        {children}
      </main>
      {pestana && <BarraCandidato actual={pestana} />}
    </div>
  );
}
