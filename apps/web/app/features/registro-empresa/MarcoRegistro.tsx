import { IconoPalomita, IconoRegresar, Logo, unir } from "@inarimex/ui";
import { type ReactNode, useState } from "react";
import { Form, Link } from "react-router";
import { EsperaNavegacion, PuntaColita } from "../recorrido/Esperas";
import { IconoSalir } from "../recorrido/iconos";
import { Estrellas, PaisajeBajo } from "../recorrido/Paisaje";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "../recorrido/PantallaDeCarga";

/**
 * Las tres etapas del alta de empresa (D-073). Agruparlas en pocas etapas con nombre hace que el
 * registro se sienta alcanzable; "Revisa y envía" cierra sin ser una etapa más.
 */
export const ETAPAS = [
  { numero: 1, nombre: "Tu empresa", tiempo: "1 minuto" },
  { numero: 2, nombre: "Dónde contratas", tiempo: "2 minutos" },
  { numero: 3, nombre: "Verificación", tiempo: "5 minutos" },
] as const;

/** 1 a 3 son las etapas; 4 es "Revisa y envía". */
export type NumeroEtapa = 1 | 2 | 3 | 4;

function ListaEtapas({ etapa }: { etapa: NumeroEtapa }) {
  return (
    <ol className="flex flex-col gap-1" aria-label="Etapas del registro">
      {ETAPAS.map((e) => {
        const hecha = e.numero < etapa;
        const actual = e.numero === etapa;
        return (
          <li
            key={e.numero}
            aria-current={actual ? "step" : undefined}
            className={unir(
              "flex items-center gap-3 rounded-campo px-3 py-2.5",
              actual && "bg-navy-700/60",
            )}
          >
            <span
              aria-hidden="true"
              className={unir(
                "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums",
                hecha && "bg-orange text-navy-900",
                actual && "bg-paper-2 text-navy",
                !hecha && !actual && "border border-navy-700 text-sky-200",
              )}
            >
              {hecha ? <IconoPalomita tamano={16} /> : e.numero}
            </span>
            <span className="flex flex-col">
              <span className={unir("font-medium", actual ? "text-paper-2" : "text-sky-200")}>
                {e.nombre}
              </span>
              <span className="text-sm text-sky-200/80">
                {hecha ? "Lista" : actual ? `Unos ${e.tiempo}` : e.tiempo}
              </span>
            </span>
            <span className="sr-only">{hecha ? ", lista" : actual ? ", en curso" : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** En celular: la etapa con su nombre y la barra que termina en la punta de la colita. */
function AvanceCelular({ etapa }: { etapa: NumeroEtapa }) {
  const actual = ETAPAS[Math.min(etapa, 3) - 1];
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <p className="truncate text-sm font-medium text-paper-2">
        {etapa === 4 ? "Revisa y envía" : actual?.nombre}
        <span className="text-sky-200 tabular-nums">
          {etapa === 4 ? "" : ` · ${etapa} de ${ETAPAS.length}`}
        </span>
      </p>
      <div className="relative h-1.5 rounded-full bg-navy-700" aria-hidden="true">
        {/* El ancho sale del CSS (registro.css): la CSP no deja estilos en línea. */}
        <div
          data-etapa={etapa}
          className="barra-registro absolute inset-y-0 left-0 rounded-full bg-orange"
        >
          <PuntaColita className="absolute -top-[5px] -right-2 w-4" />
        </div>
      </div>
    </div>
  );
}

/**
 * Marco del alta de empresa (D-073), a pantalla completa y sin el menú del panel: la atención va
 * solo a contestar.
 *   - Computadora: a la izquierda la noche de inarimex.com con las etapas y el porqué de lo que se
 *     pide; a la derecha, en claro, la pregunta como único título y sus campos.
 *   - Celular: una franja delgada arriba con la etapa y la barra; la pregunta ocupa la pantalla y el
 *     botón principal queda abajo, a la mano (`AccionRegistro`).
 * El zorro no habla en cada pregunta (REQUERIMIENTOS 9.4): solo en la entrada y al enviar.
 */
export function MarcoRegistro({
  etapa,
  pregunta,
  ayuda,
  porQue,
  regresar,
  seguirDespues = false,
  ancho = "normal",
  children,
}: {
  etapa: NumeroEtapa;
  /** La pregunta de la pantalla. Es el único título: no hay otro encima ni debajo. */
  pregunta: ReactNode;
  /** Una línea que ayuda a contestar. */
  ayuda?: ReactNode;
  /** Por qué se pide esto. En computadora va en la noche; en celular, al final, en chico. */
  porQue?: ReactNode;
  /** A dónde lleva "Regresar". Con texto propio, por ejemplo "Volver al resumen". */
  regresar?: string | { a: string; texto: string } | undefined;
  /** Ya hay empresa: puede salir al panel y regresar después sin perder lo guardado. */
  seguirDespues?: boolean;
  /**
   * "normal": una columna de lectura cómoda. "amplio": en pantalla grande usa el ancho para poner
   * cosas lado a lado (campos y mapa, grupos del resumen) en vez de una columna larga.
   */
  ancho?: "normal" | "amplio";
  children: ReactNode;
}) {
  const destino = typeof regresar === "string" ? regresar : regresar?.a;
  const textoRegresar = typeof regresar === "string" ? "Regresar" : (regresar?.texto ?? "Regresar");
  const [conCarga] = useState(seMuestraPantallaDeCarga);
  return (
    <div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[minmax(22rem,26rem)_1fr]">
      <EsperaNavegacion />
      {conCarga && <PantallaDeCarga />}

      {/* Computadora: la noche, fija mientras se llena el formulario. */}
      <aside className="relative isolate hidden overflow-hidden bg-navy-900 text-paper-2 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="absolute inset-0 -z-10" aria-hidden="true">
          <Estrellas />
          <PaisajeBajo />
        </div>
        <div className="flex flex-1 flex-col gap-10 overflow-y-auto px-8 pt-8 pb-40">
          <Link
            to="/empresa"
            aria-label="InariMex"
            className="flex min-h-11 items-center self-start"
          >
            <Logo fondo="oscuro" />
          </Link>
          <ListaEtapas etapa={etapa} />
          {porQue && (
            <p className="max-w-[30ch] text-pretty text-sky-200" aria-live="polite">
              {porQue}
            </p>
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-6 pb-5">
          {seguirDespues ? (
            <Link
              to="/empresa"
              className="flex min-h-11 items-center rounded-full px-3 font-medium text-paper-2 underline decoration-sky-500 underline-offset-4 hover:decoration-orange"
            >
              Seguir después
            </Link>
          ) : (
            <span />
          )}
          <Form method="post" action="/salir">
            <button
              type="submit"
              className="flex min-h-11 items-center gap-2 rounded-full px-3 text-sky-200 hover:bg-navy-700 hover:text-paper-2"
            >
              <IconoSalir />
              Salir
            </button>
          </Form>
        </div>
      </aside>

      {/* Celular y tableta: franja delgada. */}
      <header className="sticky top-0 z-30 bg-navy-900 pt-[env(safe-area-inset-top)] lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-2 px-3 py-2.5">
          {destino ? (
            <Link
              to={destino}
              aria-label={textoRegresar}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-sky-200 hover:bg-navy-700 hover:text-paper-2"
            >
              <IconoRegresar tamano={20} />
            </Link>
          ) : (
            <span className="w-2" />
          )}
          <AvanceCelular etapa={etapa} />
          {seguirDespues && (
            <Link
              to="/empresa"
              className="ml-1 flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm font-medium text-sky-200 hover:bg-navy-700 hover:text-paper-2"
            >
              Después
            </Link>
          )}
        </div>
      </header>

      <main className="flex min-w-0 flex-col">
        <div
          className={unir(
            "mx-auto flex w-full flex-1 flex-col gap-6 px-5 pt-8 pb-8 sm:px-6 lg:px-10 lg:pt-14 lg:pb-16 xl:pt-16",
            ancho === "amplio"
              ? "max-w-[40rem] xl:max-w-[68rem]"
              : "max-w-[40rem] xl:max-w-[44rem]",
            conCarga ? "entrada-tras-carga" : "entrada-pantalla",
          )}
        >
          <div className="flex flex-col gap-3">
            {destino && (
              <Link
                to={destino}
                className="-ml-3 hidden min-h-11 items-center gap-2 self-start rounded-full px-3 text-sky-600 hover:bg-sky-100 hover:text-navy lg:flex"
              >
                <IconoRegresar tamano={18} />
                {textoRegresar}
              </Link>
            )}
            <h1 className="text-2xl leading-tight font-semibold tracking-tight text-balance text-navy sm:text-3xl">
              {pregunta}
            </h1>
            {ayuda && <div className="text-lg text-pretty text-ink-soft">{ayuda}</div>}
          </div>
          {children}
          {porQue && <p className="text-sm text-pretty text-ink-muted lg:hidden">{porQue}</p>}
        </div>
      </main>
    </div>
  );
}

/**
 * El botón principal del paso. En celular se queda abajo mientras se desplaza la pantalla, como en
 * las apps que se usan con el pulgar; en computadora va al final del formulario.
 */
export function AccionRegistro({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={unir(
        "sticky bottom-0 z-20 -mx-5 flex flex-col gap-3 border-t border-mist bg-paper px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Un grupo de campos con su pregunta chica, sin tarjeta ni ícono: el título grande ya ubica. */
export function GrupoRegistro({
  titulo,
  texto,
  children,
}: {
  titulo: string;
  texto?: ReactNode;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4">
      <legend className="mb-1 flex flex-col gap-0.5">
        <span className="text-lg font-semibold text-navy">{titulo}</span>
        {texto && <span className="text-sm font-normal text-ink-soft">{texto}</span>}
      </legend>
      {children}
    </fieldset>
  );
}
