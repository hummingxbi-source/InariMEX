import type { EstadoVacante, Turno } from "@inarimex/esquemas";
import { IconoFlecha, unir } from "@inarimex/ui";
import { Link } from "react-router";
import { InsigniaEstado, InsigniaVigencia, type Semaforo } from "./Insignias";
import { IconoDinero, IconoReloj, IconoUbicacion } from "./iconos";
import { NOMBRE_ESTADO, NOMBRE_TURNO, rangoDeSueldo } from "./textos";

export type ResumenVacante = {
  id: string;
  titulo: string;
  estado: EstadoVacante;
  semaforo: Semaforo | null;
  dias: number | null;
  municipio: string | null;
  turno: Turno | null;
  sueldoMin: number | null;
  sueldoMax: number | null;
};

/**
 * Una vacante en la lista de la empresa (D-079): el puesto arriba con su estado, lo que más pesa
 * para el candidato (sueldo, dónde, turno) con su ícono, y abajo cuánto le queda o qué sigue. Sin
 * zorro: es una lista (IDENTIDAD, regla 3).
 */
export function TarjetaVacante({ v }: { v: ResumenVacante }) {
  const borrador = v.estado === "borrador";
  const destino = borrador ? `/empresa/vacantes/${v.id}/puesto` : `/empresa/vacantes/${v.id}`;
  const sueldo = v.sueldoMin || v.sueldoMax ? rangoDeSueldo(v.sueldoMin, v.sueldoMax) : null;
  const datos = [
    { Icono: IconoDinero, texto: sueldo, fuerte: true },
    { Icono: IconoUbicacion, texto: v.municipio },
    { Icono: IconoReloj, texto: v.turno ? NOMBRE_TURNO[v.turno] : null },
  ].filter((d) => d.texto);
  return (
    <Link
      to={destino}
      className="presionable group flex h-full flex-col gap-4 rounded-tarjeta border border-mist bg-paper-2 p-4 hover:border-sky-300 focus-visible:outline-3 focus-visible:outline-sky-500 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-lg leading-snug font-semibold text-balance break-words text-navy">
          {v.titulo}
        </h3>
        <InsigniaEstado estado={v.estado} />
      </div>
      {datos.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {datos.map(({ Icono, texto, fuerte }) => (
            <li
              key={String(texto)}
              className={unir(
                "flex items-center gap-2",
                fuerte ? "font-medium text-navy tabular-nums" : "text-ink-soft",
              )}
            >
              <Icono tamano={18} className="shrink-0 text-sky-600" />
              {texto}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-muted">Aún sin sueldo ni lugar.</p>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-mist pt-3">
        {v.semaforo ? (
          <InsigniaVigencia semaforo={v.semaforo} dias={v.dias} />
        ) : (
          <span className="text-sm text-ink-muted">
            {borrador ? "Sin publicar" : NOMBRE_ESTADO[v.estado]}
          </span>
        )}
        <span className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-sky-600 group-hover:text-navy">
          {borrador ? "Seguir editando" : "Ver vacante"}
          <IconoFlecha tamano={16} />
        </span>
      </div>
    </Link>
  );
}
