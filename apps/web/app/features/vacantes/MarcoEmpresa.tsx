import { IconoRegresar, Logo, unir } from "@inarimex/ui";
import { type ReactNode, useState } from "react";
import { Form, Link } from "react-router";
import { Campana } from "../avisos/Campana";
import { EsperaNavegacion } from "../recorrido/Esperas";
import { IconoSalir } from "../recorrido/iconos";
import { Estrellas, PaisajeVolcanes } from "../recorrido/Paisaje";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "../recorrido/PantallaDeCarga";
import { inicialesEmpresa } from "./Marca";
import "./empresa.css";

export type Avance = { nombre: string; pasos: readonly string[]; actual: number };

/**
 * En qué paso va y cuál sigue. No repite el nombre del paso actual: ese es el título. Se ve igual en
 * celular y en computadora.
 */
function BarraDePasos({ nombre, pasos, actual }: Avance) {
  const sigue = pasos[actual + 1];
  return (
    <nav aria-label={nombre} className="flex flex-col gap-2.5">
      <p className="flex justify-between gap-4 text-sm text-sky-200">
        <span className="shrink-0 font-semibold text-paper-2">
          Paso {actual + 1} de {pasos.length}
        </span>
        <span className="text-right">{sigue ? `Sigue: ${sigue}` : "Es el último"}</span>
      </p>
      <ol className="flex gap-1.5">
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
    </nav>
  );
}

/**
 * Marco de las pantallas de la empresa (Parte B): la noche de inarimex.com arriba, con el título, y
 * lo que se llena o se lee abajo, en claro (D-070). Es el mismo en todas, con o sin pasos (D-071).
 * Sin `titulo` queda solo la barra.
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
            <PaisajeVolcanes className="h-14 object-top sm:top-[calc(100%-7rem)] sm:bottom-auto sm:h-auto" />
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
              {!avance && <Campana fondo="oscuro" />}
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
            <div className="flex flex-col pb-16 sm:pb-24">
              {regresar && (
                <Link
                  to={regresar.a}
                  className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-200 hover:text-paper-2 hover:underline"
                >
                  <IconoRegresar tamano={18} />
                  {regresar.texto}
                </Link>
              )}
              <div className="flex flex-col gap-5">
                {avance && <BarraDePasos {...avance} />}
                <div className="flex flex-col gap-1.5">
                  <h1 className="text-2xl font-semibold tracking-tight text-balance break-words sm:text-3xl">
                    {titulo}
                  </h1>
                  {detalle && <div className="text-pretty text-sky-200">{detalle}</div>}
                  {junto && <div className="mt-2">{junto}</div>}
                </div>
              </div>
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
          {children}
        </div>
      </main>
    </div>
  );
}
