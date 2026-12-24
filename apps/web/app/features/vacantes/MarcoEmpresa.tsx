import { IconoRegresar, Logo, type PropsIcono, unir } from "@inarimex/ui";
import { type ReactNode, useRef, useState } from "react";
import { Form, Link, useLocation, useRouteLoaderData } from "react-router";
import { Campana } from "../avisos/Campana";
import {
  type ClaveDestino,
  type Destino,
  destinoActual,
  destinosDe,
  NOMBRE_DEL_ROL,
  type RolPanel,
  repartirParaCelular,
} from "../panel-empresa/destinos";
import { EsperaNavegacion } from "../recorrido/Esperas";
import { IconoCasa, IconoSalir } from "../recorrido/iconos";
import { PantallaDeCarga, seMuestraPantallaDeCarga } from "../recorrido/PantallaDeCarga";
import {
  IconoBuscarTalento,
  IconoCredencial,
  IconoDinero,
  IconoDocumento,
  IconoEquipo,
  IconoEscudo,
  IconoGrafica,
  IconoHeadhunting,
  IconoMaletin,
  IconoMarca,
  IconoMasOpciones,
  IconoPlan,
  IconoSucursales,
} from "./iconos";
import { inicialesEmpresa } from "./Marca";

export type Avance = { nombre: string; pasos: readonly string[]; actual: number };

/** Lo que carga routes/empresa/marco.tsx para dibujar el menú. Null mientras no hay empresa. */
export type DatosPanel = { empresa: string; rol: RolPanel } | null;

const ICONOS: Record<ClaveDestino, (p: PropsIcono) => ReactNode> = {
  inicio: ({ tamano = 24, ...p }) => <IconoCasa width={tamano} height={tamano} {...p} />,
  vacantes: IconoMaletin,
  talento: IconoBuscarTalento,
  headhunting: IconoHeadhunting,
  seguridad: IconoEscudo,
  comparativo: IconoGrafica,
  "cv-abiertos": IconoDocumento,
  sucursales: IconoSucursales,
  equipo: IconoEquipo,
  perfil: IconoMarca,
  verificacion: IconoDocumento,
  plan: IconoPlan,
  pagos: IconoDinero,
  "mis-datos": IconoCredencial,
};

/** En qué paso va (asistente de vacante). El nombre del paso no se repite: es el título. */
function BarraDePasos({ nombre, pasos, actual }: Avance) {
  return (
    <nav aria-label={nombre} className="flex items-center gap-3">
      <ol className="flex flex-1 gap-1.5">
        {pasos.map((paso, i) => (
          <li key={paso} aria-current={i === actual ? "step" : undefined} className="flex-1">
            <span className="sr-only">
              {paso}
              {i < actual && ", listo"}
            </span>
            <span
              aria-hidden="true"
              className={unir("block h-1.5 rounded-full", i <= actual ? "bg-orange" : "bg-mist")}
            />
          </li>
        ))}
      </ol>
      <span className="shrink-0 text-sm font-medium text-ink-muted tabular-nums">
        {actual + 1} de {pasos.length}
      </span>
    </nav>
  );
}

function Enlace({
  destino,
  activo,
  forma,
}: {
  destino: Destino;
  activo: boolean;
  forma: "lateral" | "riel" | "barra" | "hoja";
}) {
  const Icono = ICONOS[destino.clave];
  if (forma === "lateral" || forma === "hoja") {
    const oscuro = forma === "lateral";
    return (
      <Link
        to={destino.ruta}
        aria-current={activo ? "page" : undefined}
        className={unir(
          "flex items-center gap-3 rounded-campo px-3 font-medium transition-colors",
          // En el menú lateral, renglones de 40 px: caben todos sin desplazar en una laptop.
          oscuro ? "min-h-10 text-[0.9375rem]" : "min-h-11",
          oscuro
            ? activo
              ? "bg-navy-700 text-paper-2"
              : "text-sky-200 hover:bg-navy-700/60 hover:text-paper-2"
            : activo
              ? "bg-sky-100 text-navy"
              : "text-ink-soft hover:bg-sky-100 hover:text-navy",
        )}
      >
        <Icono tamano={20} className={unir("shrink-0", activo && oscuro && "text-orange")} />
        {destino.texto}
      </Link>
    );
  }
  return (
    <Link
      to={destino.ruta}
      aria-current={activo ? "page" : undefined}
      className={unir(
        "relative flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors",
        forma === "riel" ? "min-h-16 rounded-campo" : "min-h-14",
        forma === "riel"
          ? activo
            ? "bg-navy-700 text-paper-2"
            : "text-sky-200 hover:bg-navy-700/60 hover:text-paper-2"
          : activo
            ? "text-orange-texto"
            : "text-ink-muted hover:text-navy",
      )}
    >
      <Icono tamano={22} />
      {destino.corto}
    </Link>
  );
}

function Salir({ oscuro }: { oscuro: boolean }) {
  return (
    <Form method="post" action="/salir">
      <button
        type="submit"
        className={unir(
          "flex w-full items-center gap-3 rounded-campo px-3 font-medium",
          oscuro ? "min-h-10 text-[0.9375rem]" : "min-h-11",
          oscuro
            ? "text-sky-200 hover:bg-navy-700/60 hover:text-paper-2"
            : "text-ink-soft hover:bg-sky-100 hover:text-navy",
        )}
      >
        <IconoSalir width={20} height={20} />
        Salir
      </button>
    </Form>
  );
}

/** Computadora: menú lateral fijo en `--navy-deep` (REQUERIMIENTOS 9.1). */
function MenuLateral({
  panel,
  actual,
}: {
  panel: NonNullable<DatosPanel>;
  actual: ClaveDestino | null;
}) {
  const destinos = destinosDe(panel.rol);
  const grupos = [
    { clave: "contratar", titulo: "Contratar" },
    { clave: "empresa", titulo: "Tu empresa" },
  ] as const;
  return (
    // Un solo bloque que se desplaza (con barra delgada) si la pantalla es muy baja: sin una
    // barra de desplazamiento a media columna.
    <nav
      aria-label="Secciones de tu empresa"
      className="menu-lateral fixed inset-y-0 left-0 z-30 hidden w-62 flex-col overflow-y-auto bg-navy-deep text-paper-2 lg:flex"
    >
      <div className="flex flex-col gap-4 px-4 pt-5 pb-3">
        <div className="-mr-2 flex items-center justify-between">
          <Link to="/empresa" aria-label="Ir al inicio" className="flex min-h-11 items-center">
            <Logo fondo="oscuro" />
          </Link>
          <Campana fondo="oscuro" />
        </div>
        <div className="flex items-center gap-3 rounded-campo bg-navy-700/50 px-3 py-2">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-700 text-sm font-semibold"
          >
            {inicialesEmpresa(panel.empresa)}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{panel.empresa}</span>
            <span className="truncate text-sm text-sky-200">{NOMBRE_DEL_ROL[panel.rol]}</span>
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-4 px-4 pb-4">
        {grupos.map((g) => {
          const delGrupo = destinos.filter((d) => d.grupo === g.clave);
          if (delGrupo.length === 0) return null;
          return (
            <div key={g.clave} className="flex flex-col gap-0.5">
              <p className="px-3 pb-1 text-sm text-sky-200/70">{g.titulo}</p>
              {delGrupo.map((d) => (
                <Enlace key={d.clave} destino={d} activo={actual === d.clave} forma="lateral" />
              ))}
            </div>
          );
        })}
      </div>
      <div className="mt-auto flex flex-col gap-0.5 border-t border-navy-700 px-4 py-3">
        {destinos
          .filter((d) => d.grupo === "cuenta")
          .map((d) => (
            <Enlace key={d.clave} destino={d} activo={actual === d.clave} forma="lateral" />
          ))}
        <Salir oscuro />
      </div>
    </nav>
  );
}

/** Tableta: riel de íconos con texto corto (Material: el riel sustituye la barra inferior). */
function Riel({ panel, actual }: { panel: NonNullable<DatosPanel>; actual: ClaveDestino | null }) {
  const destinos = destinosDe(panel.rol);
  return (
    <nav
      aria-label="Secciones de tu empresa"
      className="fixed inset-y-0 left-0 z-30 hidden w-22 flex-col items-stretch gap-1 bg-navy-deep px-2 py-4 md:flex lg:hidden"
    >
      <Link
        to="/empresa"
        aria-label="Ir al inicio"
        className="flex min-h-11 items-center justify-center"
      >
        <span
          aria-hidden="true"
          className="flex size-10 items-center justify-center rounded-full bg-navy-700 text-sm font-semibold text-paper-2"
        >
          {inicialesEmpresa(panel.empresa)}
        </span>
      </Link>
      <div className="mb-2 flex justify-center">
        <Campana fondo="oscuro" />
      </div>
      {destinos.map((d) => (
        <Enlace key={d.clave} destino={d} activo={actual === d.clave} forma="riel" />
      ))}
      <Form method="post" action="/salir" className="mt-auto">
        <button
          type="submit"
          className="flex min-h-16 w-full flex-col items-center justify-center gap-1 rounded-campo text-xs font-medium text-sky-200 hover:bg-navy-700/60 hover:text-paper-2"
        >
          <IconoSalir width={22} height={22} />
          Salir
        </button>
      </Form>
    </nav>
  );
}

/** Celular: barra inferior con 4 destinos y "Más", que abre una hoja con el resto. */
function BarraInferior({
  panel,
  actual,
}: {
  panel: NonNullable<DatosPanel>;
  actual: ClaveDestino | null;
}) {
  const { barra, mas } = repartirParaCelular(destinosDe(panel.rol));
  const hoja = useRef<HTMLDialogElement>(null);
  const masActivo = mas.some((d) => d.clave === actual);
  return (
    <>
      <nav
        aria-label="Secciones de tu empresa"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-mist bg-paper-2 pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      >
        <ul className="grid grid-cols-5">
          {barra.map((d) => (
            <li key={d.clave}>
              <Enlace destino={d} activo={actual === d.clave} forma="barra" />
            </li>
          ))}
          <li className={unir(barra.length < 4 && "col-start-5")}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => hoja.current?.showModal()}
              className={unir(
                "flex min-h-14 w-full flex-col items-center justify-center gap-1 text-xs font-medium",
                masActivo ? "text-orange-texto" : "text-ink-muted hover:text-navy",
              )}
            >
              <IconoMasOpciones tamano={22} />
              Más
            </button>
          </li>
        </ul>
      </nav>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: tocar fuera cierra; con teclado, Esc ya cierra el diálogo. */}
      <dialog
        ref={hoja}
        aria-label="Más opciones"
        className="hoja-mas mx-0 mt-auto mb-0 w-full max-w-none rounded-t-[20px] bg-paper-2 p-0 text-navy md:hidden"
        onClick={(e) => {
          // Tocar fuera de la hoja la cierra.
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        <div className="flex flex-col gap-1 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <span aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-mist" />
          <p className="px-3 pb-2 text-sm text-ink-muted">
            {panel.empresa} · {NOMBRE_DEL_ROL[panel.rol]}
          </p>
          {mas.map((d) => (
            <Enlace key={d.clave} destino={d} activo={actual === d.clave} forma="hoja" />
          ))}
          <Salir oscuro={false} />
        </div>
      </dialog>
    </>
  );
}

/**
 * Marco del panel de empresa (Parte B, D-076). Ya no lleva la noche arriba: en computadora, menú
 * lateral; en tableta, riel; en celular, barra inferior. La pantalla tiene un solo encabezado:
 * regresar (si aplica), el título a la izquierda y la acción principal a la derecha.
 *
 * El alta de la empresa no usa este marco sino `MarcoRegistro` (D-073), sin menú.
 */
export function MarcoEmpresa({
  children,
  titulo,
  detalle,
  regresar,
  avance,
  junto,
  accion,
  ancho = "angosto",
}: {
  children: ReactNode;
  /** Ya no se usa para el menú (sale de routes/empresa/marco.tsx); se conserva por compatibilidad. */
  empresa?: string | undefined;
  titulo?: ReactNode;
  /** Una frase que no repita lo que ya dicen las tarjetas. */
  detalle?: ReactNode;
  regresar?: { a: string; texto: string } | undefined;
  avance?: Avance | undefined;
  /** Bajo el título. */
  junto?: ReactNode;
  /** El botón principal de la pantalla, a la derecha del título en computadora. */
  accion?: ReactNode;
  /** "angosto" para formularios (lectura cómoda); "amplio" para listas y tableros. */
  ancho?: "angosto" | "amplio";
}) {
  const [conCarga] = useState(seMuestraPantallaDeCarga);
  const datos = useRouteLoaderData("routes/empresa/marco") as { panel: DatosPanel } | undefined;
  const panel = datos?.panel ?? null;
  const { pathname } = useLocation();
  const actual = panel ? destinoActual(destinosDe(panel.rol), pathname) : null;
  const columna = ancho === "amplio" ? "max-w-5xl" : "max-w-2xl";

  return (
    <div className={unir("min-h-dvh bg-paper", panel && "md:pl-22 lg:pl-62")}>
      <EsperaNavegacion />
      {conCarga && <PantallaDeCarga />}
      {panel && (
        <>
          <MenuLateral panel={panel} actual={actual} />
          <Riel panel={panel} actual={actual} />
          <BarraInferior panel={panel} actual={actual} />
        </>
      )}

      {/* Celular: el logo y la empresa, sin repetir el menú (está abajo). */}
      <header className="flex items-center justify-between gap-3 border-b border-mist bg-paper-2 px-4 pt-[env(safe-area-inset-top)] md:hidden">
        <Link to="/empresa" aria-label="Ir al inicio" className="flex min-h-14 items-center">
          <Logo />
        </Link>
        <div className="flex min-w-0 items-center gap-1">
          {panel && (
            <span className="truncate text-sm font-medium text-ink-soft">{panel.empresa}</span>
          )}
          {!avance && <Campana />}
        </div>
      </header>

      <main className={unir(panel && "pb-24 md:pb-0")}>
        <div
          className={unir(
            "mx-auto flex w-full flex-col gap-6 px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-10",
            columna,
            conCarga ? "entrada-tras-carga" : "entrada-pantalla",
          )}
        >
          {(titulo || regresar) && (
            <div className="flex flex-col gap-3">
              {regresar && (
                <Link
                  to={regresar.a}
                  className="-ml-3 flex min-h-11 items-center gap-2 self-start rounded-full px-3 text-sky-600 hover:bg-sky-100 hover:text-navy"
                >
                  <IconoRegresar tamano={18} />
                  {regresar.texto}
                </Link>
              )}
              {titulo && (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight text-balance break-words text-navy">
                    {titulo}
                  </h1>
                  {accion && <div className="shrink-0">{accion}</div>}
                </div>
              )}
              {avance && <BarraDePasos {...avance} />}
              {junto}
            </div>
          )}
          {detalle && <div className="text-lg text-pretty text-ink-soft">{detalle}</div>}
          {children}
        </div>
      </main>
    </div>
  );
}
