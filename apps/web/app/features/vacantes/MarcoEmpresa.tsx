import { Logo } from "@inarimex/ui";
import { type ReactNode, useState } from "react";
import { Form, Link } from "react-router";
import { EsperaNavegacion } from "../recorrido/Esperas";
import { IconoSalir } from "../recorrido/iconos";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "../recorrido/PantallaDeCarga";

/**
 * Marco de las pantallas de la empresa (Parte B). Mismo esqueleto que el del candidato, con tono
 * más sobrio (docs/IDENTIDAD.md, sección 5): barra arriba con el logo, "Mi empresa" y salir.
 * Las esperas son las mismas (`EsperaNavegacion`). Pensado para 360 px y crece hasta 42 rem.
 */
export function MarcoEmpresa({ children, empresa }: { children: ReactNode; empresa?: string }) {
  const [conCarga] = useState(seMuestraPantallaDeCarga);
  return (
    <div className="min-h-dvh bg-paper">
      <EsperaNavegacion />
      {conCarga && <PantallaDeCarga />}
      <header className="border-b border-mist bg-paper-2">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/empresa" aria-label="Ir al inicio de mi empresa" className="shrink-0">
            <Logo />
          </Link>
          <div className="flex min-w-0 items-center gap-1">
            {empresa && (
              <Link
                to="/empresa/perfil"
                className="truncate rounded-campo px-3 py-2 text-sm font-medium text-sky-600 hover:bg-sky-100 hover:text-navy"
              >
                {empresa}
              </Link>
            )}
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
        </div>
      </header>
      <main
        className={`mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6 sm:py-10 ${conCarga ? "entrada-tras-carga" : "entrada-pantalla"}`}
      >
        {children}
      </main>
    </div>
  );
}
