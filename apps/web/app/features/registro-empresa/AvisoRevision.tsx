import { IconoAlerta } from "@inarimex/ui";
import { TarjetaPendiente } from "../panel-empresa/TarjetaPendiente";

/** Lo que pidió corregir InariMex. Se repite en cada paso, porque no sabemos a cuál se refiere. */
export function AvisoRevision({ estado, motivo }: { estado: string; motivo: string | null }) {
  if (!motivo || (estado !== "correccion_pedida" && estado !== "rechazada")) return null;
  const rechazada = estado === "rechazada";
  return (
    <TarjetaPendiente
      Icono={IconoAlerta}
      tono={rechazada ? "alto" : "atencion"}
      titulo={rechazada ? "Ya puedes volver a solicitar" : "Nos falta que corrijas algo"}
      pie={<MotivoRevision motivo={motivo} previo={rechazada} />}
    >
      {rechazada
        ? "Corrige lo que te pedimos y vuelve a enviar."
        : "Corrígelo y vuelve a enviar. Lo demás sigue guardado."}
    </TarjetaPendiente>
  );
}

/** El motivo que escribió quien revisó, como cita: es su voz, no la de la app. */
export function MotivoRevision({ motivo, previo = false }: { motivo: string; previo?: boolean }) {
  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="text-sm text-ink-muted">
        {previo ? "La vez pasada te dijimos" : "Lo que encontramos"}
      </figcaption>
      <blockquote className="text-pretty text-navy">{motivo}</blockquote>
    </figure>
  );
}
