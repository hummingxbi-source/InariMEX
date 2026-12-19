import { IconoPalomita, IconoRegresar, Logo, unir } from "@inarimex/ui";
import { type ReactNode, useState } from "react";
import { Form, Link } from "react-router";
import { EsperaNavegacion } from "../recorrido/Esperas";
import { IconoSalir } from "../recorrido/iconos";
import { Estrellas, PaisajeVolcanes } from "../recorrido/Paisaje";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "../recorrido/PantallaDeCarga";
import { inicialesEmpresa } from "./Marca";
import "./empresa.css";

export type Paso = {
  clave: string;
  titulo: string;
  estado: "hecho" | "actual" | "pendiente";
  /** Si ya se puede volver a él. */
  a?: string | undefined;
};

/** En celular: un tramo por paso. En computadora: la lista con sus nombres. */
function Pasos({ pasos, nombre, juntos }: { pasos: Paso[]; nombre: string; juntos: boolean }) {
  const actual = pasos.findIndex((p) => p.estado === "actual");
  return (
    <nav aria-label={nombre}>
      <p className="text-sm font-medium text-sky-200 lg:hidden">
        Paso {actual + 1} de {pasos.length}
      </p>
      <ol className="mt-2 flex gap-1.5 lg:mt-0 lg:flex-col lg:gap-0">
        {pasos.map((p, i) => {
          const texto = (
            <span
              className={unir(
                "sr-only lg:not-sr-only lg:leading-8",
                p.estado === "actual" ? "lg:font-semibold lg:text-paper-2" : "lg:text-sky-200",
              )}
            >
              {p.titulo}
              {p.estado === "hecho" && <span className="sr-only">, listo</span>}
            </span>
          );
          return (
            <li
              key={p.clave}
              aria-current={p.estado === "actual" ? "step" : undefined}
              className={unir(
                "relative flex-1 lg:flex lg:flex-none lg:gap-4",
                juntos ? "lg:min-h-11" : "lg:min-h-14",
              )}
            >
              <span
                aria-hidden="true"
                className={unir(
                  "block h-1.5 rounded-full lg:hidden",
                  p.estado === "pendiente" ? "bg-navy-700" : "bg-orange",
                )}
              />
              {i < pasos.length - 1 && (
                <span
                  aria-hidden="true"
                  className={unir(
                    "absolute top-8 bottom-0 left-[15px] hidden w-0.5 lg:block",
                    p.estado === "hecho" ? "bg-orange" : "bg-navy-700",
                  )}
                />
              )}
              <span
                aria-hidden="true"
                className={unir(
                  "hidden size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold tabular-nums lg:flex",
                  p.estado === "hecho" && "border-orange bg-orange text-navy-900",
                  p.estado === "actual" && "border-orange text-paper-2",
                  p.estado === "pendiente" && "border-navy-700 text-sky-200",
                )}
              >
                {p.estado === "hecho" ? <IconoPalomita tamano={18} /> : i + 1}
              </span>
              {p.a ? (
                <Link to={p.a} className="enlace-paso">
                  {texto}
                </Link>
              ) : (
                texto
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/**
 * Marco de las pantallas de la empresa (Parte B): la noche de inarimex.com arriba, con el título, y
 * lo que se llena o se lee abajo, en claro (D-070). Con `pasos`, en computadora la cabecera se vuelve
 * un panel fijo a la izquierda. Sin `titulo` queda solo la barra.
 */
export function MarcoEmpresa({
  children,
  empresa,
  titulo,
  detalle,
  regresar,
  pasos,
  nombrePasos = "Pasos",
  junto,
}: {
  children: ReactNode;
  empresa?: string | undefined;
  titulo?: ReactNode;
  detalle?: ReactNode;
  regresar?: { a: string; texto: string } | undefined;
  pasos?: Paso[] | undefined;
  nombrePasos?: string;
  /** Bajo el título, dentro de la cabecera. */
  junto?: ReactNode;
}) {
  const [conCarga] = useState(seMuestraPantallaDeCarga);
  const lateral = Boolean(pasos);
  return (
    <div
      className={unir(
        "min-h-dvh bg-paper",
        lateral && "lg:grid lg:grid-cols-[minmax(22rem,30%)_1fr]",
      )}
    >
      <EsperaNavegacion />
      {conCarga && <PantallaDeCarga />}
      <header
        className={unir(
          "relative isolate overflow-hidden bg-navy-900 pt-[env(safe-area-inset-top)] text-paper-2",
          lateral && "lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto",
        )}
      >
        {titulo && (
          <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
            <Estrellas />
            <PaisajeVolcanes
              className={unir(
                "h-14 object-top",
                lateral
                  ? unir("sm:h-20", junto ? "lg:h-24" : "lg:h-44")
                  : "sm:top-[calc(100%-7rem)] sm:bottom-auto sm:h-auto",
              )}
            />
          </div>
        )}
        <div
          className={unir(
            "mx-auto flex max-w-2xl flex-col px-4",
            lateral && "lg:min-h-full lg:max-w-none lg:px-8",
            lateral && (junto ? "lg:pb-24" : "lg:pb-44"),
          )}
        >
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
                  <span className={unir("hidden truncate sm:inline", lateral && "lg:hidden")}>
                    {empresa}
                  </span>
                  <span
                    aria-hidden="true"
                    className={unir(
                      "flex size-9 items-center justify-center rounded-full bg-navy-700 font-semibold text-paper-2 sm:hidden",
                      lateral && "lg:flex",
                    )}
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
            <div className={unir("flex flex-col pb-16 sm:pb-24", lateral && "lg:pt-6 lg:pb-0")}>
              {regresar && (
                <Link
                  to={regresar.a}
                  className="inline-flex min-h-11 items-center gap-1.5 self-start text-sky-200 hover:text-paper-2 hover:underline"
                >
                  <IconoRegresar tamano={18} />
                  {regresar.texto}
                </Link>
              )}
              <div className={unir("flex flex-col gap-4", pasos && "lg:flex-col-reverse lg:gap-9")}>
                {pasos && <Pasos pasos={pasos} nombre={nombrePasos} juntos={Boolean(junto)} />}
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
      <main
        className={unir(
          "relative bg-paper",
          Boolean(titulo) && "-mt-4 rounded-t-[20px]",
          lateral && "lg:mt-0 lg:rounded-none",
        )}
      >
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
