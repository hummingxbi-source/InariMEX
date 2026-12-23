import { clasesBoton, IconoFlecha, unir } from "@inarimex/ui";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { IconoSucursal, IconoUbicacion } from "../vacantes/iconos";

export type SucursalEnLista = {
  id: string;
  nombreCorto: string | null;
  domicilio: string;
  municipio: string;
  cp: string;
  estado: "pendiente" | "verificada" | "rechazada";
};

const ESTADO: Record<SucursalEnLista["estado"], { texto: string; clases: string }> = {
  verificada: { texto: "Verificada", clases: "bg-cumple-fondo text-cumple" },
  pendiente: { texto: "En revisión", clases: "bg-orange-100 text-orange-texto" },
  rechazada: { texto: "Corrige el domicilio", clases: "bg-no-cumple-fondo text-no-cumple" },
};

/** La tarjeta abre la sucursal, o solo la muestra. */
function Envoltura({
  a,
  className,
  children,
}: {
  a: string | null;
  className: string;
  children: ReactNode;
}) {
  return a ? (
    <Link
      to={a}
      className={unir(
        className,
        "presionable hover:border-sky-300 focus-visible:outline-3 focus-visible:outline-sky-500",
      )}
    >
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

/**
 * Sucursales de la empresa (D-081). Cada tarjeta sigue el mismo orden, para leerlas de un vistazo:
 *   1. Cabecera: el ícono, el nombre de la sucursal y, debajo, cómo la ven los candidatos; el
 *      estado de la revisión arriba a la derecha, siempre en el mismo lugar.
 *   2. Cuerpo: el domicilio con su pin, y municipio y código postal aparte.
 *   3. Pie: qué se puede hacer, abajo a la derecha. Todas miden lo mismo en la fila.
 */
export function ListaSucursales({
  sucursales,
  agregar,
  mostrarEstado = false,
  editable = true,
  empresa,
}: {
  sucursales: SucursalEnLista[];
  agregar: boolean;
  mostrarEstado?: boolean;
  /** Quien no administra la cuenta las ve, pero no las abre para cambiarlas. */
  editable?: boolean;
  /** Nombre general: con él se muestra "Así la ven" (Hospital Jardín Neza). */
  empresa?: string;
}) {
  return (
    <div className="flex flex-col gap-3">
      <ul className={unir("grid gap-3", sucursales.length > 1 && "lg:grid-cols-2")}>
        {sucursales.map((s, n) => {
          const completa = Boolean(s.domicilio && s.cp && (s.nombreCorto || mostrarEstado));
          const nombre = s.nombreCorto ?? (mostrarEstado ? "Tu sucursal" : `Sucursal ${n + 1}`);
          const estado = ESTADO[s.estado];
          return (
            <li key={s.id} className="flex">
              <Envoltura
                a={editable ? `/empresa/sucursales/${s.id}` : null}
                className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_1fr_auto] gap-x-4 gap-y-4 rounded-tarjeta border border-mist bg-paper-2 p-4 sm:p-5"
              >
                <span
                  aria-hidden="true"
                  className="flex size-12 items-center justify-center rounded-campo bg-navy text-paper-2"
                >
                  <IconoSucursal tamano={24} />
                </span>
                <div className="flex min-w-0 flex-col justify-center">
                  <h3 className="text-lg leading-snug font-semibold break-words text-navy">
                    {nombre}
                  </h3>
                  {empresa && s.nombreCorto && (
                    <p className="line-clamp-2 text-sm text-ink-muted">
                      Así la ven: {empresa} {s.nombreCorto}
                    </p>
                  )}
                </div>
                {mostrarEstado ? (
                  <span
                    className={unir(
                      "self-start rounded-full px-2.5 py-0.5 text-sm font-medium whitespace-nowrap",
                      estado.clases,
                    )}
                  >
                    {estado.texto}
                  </span>
                ) : (
                  <span />
                )}

                <div className="col-span-3 flex min-w-0 gap-3 self-start rounded-campo bg-paper px-3 py-2.5">
                  <IconoUbicacion tamano={20} className="mt-0.5 shrink-0 text-sky-600" />
                  {completa ? (
                    <div className="flex min-w-0 flex-col">
                      <p className="line-clamp-2 text-navy">{s.domicilio}</p>
                      <p className="text-sm text-ink-muted tabular-nums">
                        {[s.municipio, s.cp && `CP ${s.cp}`].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  ) : (
                    <p className="font-medium text-orange-texto">Falta su nombre o su domicilio</p>
                  )}
                </div>

                {editable && (
                  <span className="col-span-3 -mt-1 inline-flex items-center justify-end gap-1 self-end text-sm font-medium text-sky-600">
                    {completa ? "Ver y cambiar" : "Completar"}
                    <IconoFlecha tamano={16} />
                  </span>
                )}
              </Envoltura>
            </li>
          );
        })}
      </ul>
      {agregar && (
        <Link to="/empresa/sucursales/nueva" className={clasesBoton("contorno", true)}>
          Agregar otra sucursal
        </Link>
      )}
    </div>
  );
}
