import type { Turno } from "@inarimex/esquemas";
import { unir } from "@inarimex/ui";
import { type FormEvent, type ReactNode, useState } from "react";
import { IconoDinero, IconoReloj, IconoUbicacion } from "./iconos";
import { LogoEmpresa } from "./Marca";
import { NOMBRE_TURNO, rangoDeSueldo } from "./textos";

export type DatosTarjeta = {
  titulo: string;
  sueldoMin: number | null;
  sueldoMax: number | null;
  turno: Turno | null;
  municipio: string | null;
};

const pesos = (texto: string) => Number(texto.replace(/\D/g, "")) || null;

/** La tarjeta sigue lo que se escribe en el formulario, sin esperar a guardar. */
export function useTarjetaEnVivo(inicial: DatosTarjeta) {
  const [datos, setDatos] = useState(inicial);
  return {
    datos,
    alEscribir: ({ target }: FormEvent<HTMLFormElement>) => {
      if (!(target instanceof HTMLInputElement)) return;
      const { name, value } = target;
      if (name === "sueldoMin" || name === "sueldoMax") {
        setDatos((d) => ({ ...d, [name]: pesos(value) }));
      } else if (name === "titulo" || name === "municipio" || name === "turno") {
        setDatos((d) => ({ ...d, [name]: value }));
      }
    },
  };
}

function Dato({ Icono, children }: { Icono: typeof IconoReloj; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <Icono tamano={18} className="shrink-0 text-sky-600" />
      {children}
    </span>
  );
}

/** Cómo se va viendo la vacante en la lista del candidato. */
export function TarjetaEnVivo({
  empresa,
  datos: d,
  className,
}: {
  empresa: string;
  datos: DatosTarjeta;
  className?: string;
}) {
  const conSueldo = d.sueldoMin !== null || d.sueldoMax !== null;
  return (
    <section aria-label="Así se va viendo" className={unir("flex flex-col gap-2", className)}>
      <p className="text-sm font-medium text-ink-muted lg:text-sky-200">
        Así la verán los candidatos
      </p>
      <div className="flex flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4">
        <div className="flex items-center gap-3">
          <LogoEmpresa empresa={empresa} />
          <div className="flex min-w-0 flex-col">
            <p
              className={unir(
                "leading-snug font-semibold break-words",
                d.titulo.trim() ? "text-navy" : "text-ink-muted",
              )}
            >
              {d.titulo.trim() || "Nombre del puesto"}
            </p>
            <p className="truncate text-sm text-ink-soft">{empresa}</p>
          </div>
        </div>
        <div className="flex flex-col gap-1.5 text-sm text-ink-soft">
          <Dato Icono={IconoDinero}>
            <span className={unir("tabular-nums", conSueldo && "font-semibold text-navy")}>
              {rangoDeSueldo(d.sueldoMin ?? d.sueldoMax, d.sueldoMax ?? d.sueldoMin)}
            </span>
          </Dato>
          <Dato Icono={IconoReloj}>{d.turno ? NOMBRE_TURNO[d.turno] : "Turno por definir"}</Dato>
          <Dato Icono={IconoUbicacion}>{d.municipio?.trim() || "Municipio por definir"}</Dato>
        </div>
      </div>
    </section>
  );
}
