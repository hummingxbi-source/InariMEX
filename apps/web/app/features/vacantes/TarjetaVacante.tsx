import type { EstadoVacante, Turno } from "@inarimex/esquemas";
import { IconoFlecha, unir } from "@inarimex/ui";
import { Link } from "react-router";
import { ConfirmarAccion } from "../panel-empresa/ConfirmarAccion";
import { InsigniaEstado, InsigniaVigencia, type Semaforo } from "./Insignias";
import { IconoReloj, IconoUbicacion } from "./iconos";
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

const ACTIVAS: readonly EstadoVacante[] = ["publicada", "pausada", "en_revision"];

/**
 * Una vacante en la lista de la empresa (D-080). Cada estado se ve distinto a primera vista:
 *   - Activa (publicada, pausada, en revisión): la misma cabecera azul marino con el sueldo en
 *     naranja que ve el candidato, para que la empresa reconozca "su" vacante como la verán.
 *   - Borrador: borde punteado sobre papel, como algo a medio hacer, con "Seguir editando" y
 *     "Borrar" (pide confirmar).
 *   - Cerrada o vencida: apagada.
 * Toda la tarjeta abre la vacante; Borrar queda encima, aparte. Sin zorro: es una lista
 * (IDENTIDAD, regla 3).
 */
export function TarjetaVacante({ v, borrable = false }: { v: ResumenVacante; borrable?: boolean }) {
  const borrador = v.estado === "borrador";
  const activa = ACTIVAS.includes(v.estado);
  const destino = borrador ? `/empresa/vacantes/${v.id}/puesto` : `/empresa/vacantes/${v.id}`;
  const sueldo = v.sueldoMin || v.sueldoMax ? rangoDeSueldo(v.sueldoMin, v.sueldoMax) : null;
  const lugar = [
    { Icono: IconoUbicacion, texto: v.municipio },
    { Icono: IconoReloj, texto: v.turno ? NOMBRE_TURNO[v.turno] : null },
  ].filter((d) => d.texto);
  // El título es la liga; su ::after cubre la tarjeta para que todo sea clicable.
  const titulo = (clases: string) => (
    <h3
      className={unir(
        "min-w-0 text-lg leading-snug font-semibold text-balance break-words",
        clases,
      )}
    >
      <Link
        to={destino}
        className="after:absolute after:inset-0 after:rounded-tarjeta focus-visible:outline-none"
      >
        {v.titulo}
      </Link>
    </h3>
  );
  const datos = lugar.length > 0 && (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
      {lugar.map(({ Icono, texto }) => (
        <li key={String(texto)} className="flex items-center gap-1.5 text-ink-soft">
          <Icono tamano={18} className="shrink-0 text-sky-600" />
          {texto}
        </li>
      ))}
    </ul>
  );

  if (activa) {
    return (
      <article className="presionable group relative flex h-full flex-col overflow-hidden rounded-tarjeta border border-navy bg-paper-2 has-focus-visible:outline-3 has-focus-visible:outline-sky-500">
        <header className="flex flex-col gap-1 bg-navy px-4 py-4 text-paper-2 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            {titulo("text-paper-2")}
            <InsigniaEstado estado={v.estado} enFondoOscuro />
          </div>
          <p className="font-semibold text-orange-300 tabular-nums">
            {sueldo ?? "Sueldo por definir"}
          </p>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 sm:px-5">
          {datos}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
            {v.semaforo ? (
              <InsigniaVigencia semaforo={v.semaforo} dias={v.dias} />
            ) : (
              <span className="text-sm text-ink-muted">{NOMBRE_ESTADO[v.estado]}</span>
            )}
            <span className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-sky-600 group-hover:text-navy">
              Ver vacante
              <IconoFlecha tamano={16} />
            </span>
          </div>
        </div>
      </article>
    );
  }

  if (borrador) {
    return (
      <article className="presionable group relative flex h-full flex-col gap-3 rounded-tarjeta border-2 border-dashed border-sky-300 bg-paper p-4 hover:border-sky-500 has-focus-visible:outline-3 has-focus-visible:outline-sky-500 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          {titulo("text-navy")}
          <InsigniaEstado estado="borrador" />
        </div>
        <p className="text-ink-soft tabular-nums">{sueldo ?? "Aún sin sueldo"}</p>
        {datos}
        <div className="relative z-10 mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-sky-300 pt-3">
          {borrable ? (
            <ConfirmarAccion
              boton="Borrar"
              variante="texto"
              titulo="¿Borrar este borrador?"
              confirmar="Sí, borrar"
              campos={{ intento: "borrar", id: v.id }}
            >
              Se borra todo lo que escribiste de "{v.titulo}" y no se puede recuperar.
            </ConfirmarAccion>
          ) : (
            <span className="text-sm text-ink-muted">Sin publicar</span>
          )}
          <Link
            to={destino}
            className="ml-auto inline-flex min-h-11 items-center gap-1 text-sm font-medium text-sky-600 hover:text-navy"
          >
            Seguir editando
            <IconoFlecha tamano={16} />
          </Link>
        </div>
      </article>
    );
  }

  return (
    <article className="group relative flex h-full flex-col gap-3 rounded-tarjeta border border-mist bg-paper p-4 hover:border-sky-300 has-focus-visible:outline-3 has-focus-visible:outline-sky-500 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        {titulo("text-ink-soft")}
        <InsigniaEstado estado={v.estado} />
      </div>
      <p className="text-ink-muted tabular-nums">{sueldo ?? "Sueldo por definir"}</p>
      {datos}
    </article>
  );
}
