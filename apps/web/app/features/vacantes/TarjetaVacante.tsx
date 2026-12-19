import type { EstadoVacante, Turno } from "@inarimex/esquemas";
import { Link } from "react-router";
import { InsigniaEstado, InsigniaVigencia, type Semaforo } from "./Insignias";
import { NOMBRE_TURNO, rangoDeSueldo } from "./textos";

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

/** Una vacante en la lista de la empresa. Sin zorro: es una lista (IDENTIDAD, regla 3). */
export function TarjetaVacante({ v }: { v: ResumenVacante }) {
  const destino =
    v.estado === "borrador" ? `/empresa/vacantes/${v.id}/puesto` : `/empresa/vacantes/${v.id}`;
  const detalle = [v.municipio, v.turno ? NOMBRE_TURNO[v.turno] : null].filter(Boolean).join(" · ");
  return (
    <Link
      to={destino}
      className="flex flex-col gap-3 rounded-tarjeta border border-mist bg-paper-2 p-4 hover:border-sky-300 focus-visible:outline-3 focus-visible:outline-sky-500 sm:p-5"
    >
      <div className="flex flex-col gap-0.5">
        <h3 className="font-semibold text-navy">{v.titulo}</h3>
        {detalle && <p className="text-sm text-ink-soft">{detalle}</p>}
        <p className="text-sm text-ink-soft tabular-nums">
          {rangoDeSueldo(v.sueldoMin, v.sueldoMax)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <InsigniaEstado estado={v.estado} />
        {v.semaforo && <InsigniaVigencia semaforo={v.semaforo} dias={v.dias} />}
      </div>
    </Link>
  );
}
