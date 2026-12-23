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
 * Sucursales de la empresa, como tarjetas (D-079): el local con su ícono, el domicilio con su pin y
 * el estado de la revisión a la vista. `mostrarEstado`: la empresa ya pasó su revisión.
 */
export function ListaSucursales({
  sucursales,
  agregar,
  mostrarEstado = false,
  editable = true,
}: {
  sucursales: SucursalEnLista[];
  agregar: boolean;
  mostrarEstado?: boolean;
  /** Quien no administra la cuenta las ve, pero no las abre para cambiarlas. */
  editable?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <ul className={unir("grid gap-3", sucursales.length > 1 && "lg:grid-cols-2")}>
        {sucursales.map((s, n) => {
          const completa = Boolean(s.domicilio && s.cp && s.nombreCorto);
          const nombre = s.nombreCorto ?? (mostrarEstado ? "Tu sucursal" : `Sucursal ${n + 1}`);
          const estado = ESTADO[s.estado];
          return (
            <li key={s.id} className="flex">
              <Envoltura
                a={editable ? `/empresa/sucursales/${s.id}` : null}
                className="flex w-full flex-col gap-4 rounded-tarjeta border border-mist bg-paper-2 p-4 sm:p-5"
              >
                <div className="flex items-start gap-4">
                  <span
                    aria-hidden="true"
                    className="flex size-12 shrink-0 items-center justify-center rounded-campo bg-navy text-paper-2"
                  >
                    <IconoSucursal tamano={24} />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h3 className="text-lg leading-snug font-semibold text-navy">{nombre}</h3>
                      {mostrarEstado && (
                        <span
                          className={unir(
                            "rounded-full px-2.5 py-0.5 text-sm font-medium",
                            estado.clases,
                          )}
                        >
                          {estado.texto}
                        </span>
                      )}
                    </div>
                    {completa || mostrarEstado ? (
                      <>
                        <p className="flex items-start gap-1.5 text-ink-soft">
                          <IconoUbicacion tamano={18} className="mt-0.5 shrink-0 text-sky-600" />
                          <span className="min-w-0 break-words">{s.domicilio}</span>
                        </p>
                        <p className="pl-6 text-sm text-ink-muted tabular-nums">
                          {[s.municipio, s.cp && `CP ${s.cp}`].filter(Boolean).join(" · ")}
                        </p>
                      </>
                    ) : (
                      <p className="text-sm font-medium text-orange-texto">
                        Falta su nombre o su domicilio
                      </p>
                    )}
                  </div>
                </div>
                {editable && (
                  <span className="mt-auto inline-flex items-center gap-1 self-end text-sm font-medium text-sky-600">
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
