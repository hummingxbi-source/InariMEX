import { Logo } from "@inarimex/ui";
import type { ReactNode } from "react";
import { BarraCandidato, type Pestana } from "../recorrido/BarraCandidato";
import "../recorrido/instalar";
import { Form, Link } from "react-router";
import { borrarTodosLosBorradores } from "./borrador";

/**
 * Marco de las pantallas del candidato: barra superior y contenido angosto, pensado para 360 px.
 * Con `pestana`, muestra la barra de pestañas de abajo (secciones principales). Sin ella, es una
 * pantalla de tarea (el asistente de CV): solo el paso y su botón principal.
 */
export function MarcoCandidato({ children, pestana }: { children: ReactNode; pestana?: Pestana }) {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="border-b border-mist bg-paper-2">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to="/candidato" aria-label="Ir a mi inicio">
            <Logo />
          </Link>
          <Form method="post" action="/salir" onSubmit={borrarTodosLosBorradores}>
            <button type="submit" className="min-h-11 px-2 text-sm text-sky-600 hover:underline">
              Salir
            </button>
          </Form>
        </div>
      </header>
      <main
        className={`mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6 sm:py-10 ${pestana ? "pb-28" : ""}`}
      >
        {children}
      </main>
      {pestana && <BarraCandidato actual={pestana} />}
    </div>
  );
}
