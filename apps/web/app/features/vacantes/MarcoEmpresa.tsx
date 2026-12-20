import { IconoRegresar, Logo, unir } from "@inarimex/ui";
import { type ReactNode, useState } from "react";
import { Form, Link } from "react-router";
import { EsperaNavegacion } from "../recorrido/Esperas";
import { IconoSalir } from "../recorrido/iconos";
import { Estrellas, PaisajeBajo } from "../recorrido/Paisaje";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "../recorrido/PantallaDeCarga";
import { inicialesEmpresa } from "./Marca";
import "./empresa.css";

export type Avance = { nombre: string; pasos: readonly string[]; actual: number };

/** En qué paso va. El nombre del paso no se repite: es el título. */
function BarraDePasos({ nombre, pasos, actual }: Avance) {
  return (
    <nav aria-label={nombre} className="flex flex-1 items-center gap-3">
      <ol className="flex flex-1 gap-1.5">
        {pasos.map((paso, i) => (
          <li key={paso} aria-current={i === actual ? "step" : undefined} className="flex-1">
            <span className="sr-only">
              {paso}
              {i < actual && ", listo"}
            </span>
            <span
              aria-hidden="true"
              className={unir(
                "block h-1.5 rounded-full",
                i <= actual ? "bg-orange" : "bg-navy-700",
              )}
            />
          </li>
        ))}
      </ol>
      <span className="shrink-0 text-sm font-medium text-sky-200 tabular-nums">
        {actual + 1} de {pasos.length}
      </span>
    </nav>
  );
}

/**
 * Marco de las pantallas de la empresa (Parte B): la noche de inarimex.com arriba, con el título, y
 * lo que se llena o se lee abajo, en claro (D-070). Es el mismo en todas, con o sin pasos (D-071).
 * Arriba solo va lo que ubica: en qué paso va y el título. La explicación (`detalle`) abre la parte
 * clara (D-072). Sin `titulo` queda solo la barra.
 */
export function MarcoEmpresa({
  children,
  empresa,
  titulo,
  detalle,
  regresar,
  avance,
  junto,
}: {
  children: ReactNode;
  empresa?: string | undefined;
  titulo?: ReactNode;
  /** Una frase que no repita lo que ya dicen las tarjetas. */
  detalle?: ReactNode;
  regresar?: { a: string; texto: string } | undefined;
  avance?: Avance | undefined;
  /** Bajo el título, dentro de la cabecera. */
  junto?: ReactNode;
}) {
  const [conCarga] = useState(seMuestraPantallaDeCarga);
  return (
    <div className="min-h-dvh bg-paper">
      <EsperaNavegacion />
      {conCarga && <PantallaDeCarga />}
      <header className="relative isolate overflow-hidden bg-navy-900 pt-[env(safe-area-inset-top)] text-paper-2">
        {titulo && (
          <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
            <Estrellas />
            <PaisajeBajo />
          </div>
        )}
        <div className="mx-auto flex max-w-2xl flex-col px-4">
          <div className="flex items-center justify-between gap-3 py-2.5 lg:py-4">
            <Link
              to="/empresa"
              aria-label="Ir al inicio de mi empresa"
              className="flex min-h-11 shrink-0 items-center"
            >
              <Logo fondo="oscuro" />
            </Link>
            <div className="flex min-w-0 items-center gap-1">
              {empresa && (
                <Link
                  to="/empresa/perfil"
                  aria-label={`Perfil de ${empresa}`}
                  className="flex min-h-11 min-w-0 items-center rounded-campo px-1 text-sm sm:px-3 font-medium text-sky-200 hover:bg-navy-700 hover:text-paper-2"
                >
                  <span className="hidden truncate sm:inline">{empresa}</span>
                  <span
                    aria-hidden="true"
                    className="flex size-9 items-center justify-center rounded-full bg-navy-700 font-semibold text-paper-2 sm:hidden"
                  >
                    {inicialesEmpresa(empresa)}
                  </span>
                </Link>
              )}
              <Form method="post" action="/salir">
                <button
                  type="submit"
                  aria-label="Salir"
                  title="Salir"
                  className="flex size-11 items-center justify-center rounded-full text-sky-200 hover:bg-navy-700 hover:text-paper-2"
                >
                  <IconoSalir />
                </button>
              </Form>
            </div>
          </div>
          {titulo && (
            <div className="flex flex-col pb-32 sm:pb-40">
              {(regresar || avance) && (
                <div className="flex min-h-11 items-center gap-1">
                  {regresar && (
                    <Link
                      to={regresar.a}
                      aria-label={avance ? "Regresar" : undefined}
                      title={avance ? "Regresar" : undefined}
                      className="-ml-3 flex min-h-11 min-w-11 items-center gap-2 rounded-full px-3 text-sky-200 hover:bg-navy-700 hover:text-paper-2"
                    >
                      <IconoRegresar tamano={20} />
                      {!avance && regresar.texto}
                    </Link>
                  )}
                  {avance && <BarraDePasos {...avance} />}
                </div>
              )}
              <h1 className="mt-2 text-[1.75rem] leading-tight font-semibold tracking-tight text-balance break-words sm:mt-3 sm:text-4xl">
                {titulo}
              </h1>
              {junto && <div className="mt-2">{junto}</div>}
            </div>
          )}
        </div>
      </header>
      {/* La hoja clara se monta sobre la noche: da profundidad sin sombras. */}
      <main className={unir("relative bg-paper", Boolean(titulo) && "-mt-4 rounded-t-[20px]")}>
        <div
          className={unir(
            "mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6 sm:py-10",
            conCarga ? "entrada-tras-carga" : "entrada-pantalla",
          )}
        >
          {detalle && <div className="text-lg text-pretty text-ink-soft">{detalle}</div>}
          {children}
        </div>
      </main>
    </div>
  );
}
