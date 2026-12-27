import { Aviso } from "@inarimex/ui";
import type { Renglon } from "./ficha";

/** Un renglón de la ficha: la etiqueta a la izquierda y el dato a la derecha. */
function FilaDeFicha({ etiqueta, valor, detalle }: Renglon) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-mist py-3.5">
      <dt className="shrink-0 text-xs font-semibold tracking-wide text-ink-muted uppercase">
        {etiqueta}
      </dt>
      <dd className="min-w-0 text-right break-words">
        <span className="text-[17px] font-semibold text-navy">{valor}</span>
        {detalle && <span className="block text-sm text-ink-soft">{detalle}</span>}
      </dd>
    </div>
  );
}

/** RF-32 · La ficha de la vacante. El contrato por honorarios lleva su aviso (EMPRESA-CIERRE 1.4). */
export function FichaVacante({
  renglones,
  honorarios,
}: {
  renglones: Renglon[];
  honorarios: boolean;
}) {
  return (
    <>
      <dl className="-mt-2 flex flex-col">
        {renglones.map((r) => (
          <FilaDeFicha key={r.etiqueta} {...r} />
        ))}
      </dl>
      {honorarios && (
        <Aviso tono="atencion" titulo="Es por honorarios">
          Sin prestaciones de ley. Tú emites recibo.
        </Aviso>
      )}
    </>
  );
}
