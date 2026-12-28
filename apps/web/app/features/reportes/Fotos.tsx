import { IconoAlerta } from "@inarimex/ui";
import { useId } from "react";

/** Fotos o capturas de un reporte. El servidor revisa cuántas son, cuánto pesan y su tipo. */
export function Fotos({ error }: { error?: string | undefined }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">
        Fotos o capturas (opcional)
      </label>
      <input
        id={id}
        type="file"
        name="fotos"
        multiple
        accept="image/jpeg,image/png,image/webp"
        aria-invalid={!!error}
        aria-describedby={`${id}-ayuda${error ? ` ${id}-error` : ""}`}
        className="min-h-12 w-full rounded-campo border border-mist bg-paper-2 px-3 py-2.5 text-navy"
      />
      <p id={`${id}-ayuda`} className="text-sm text-ink-muted">
        Hasta 3. Solo las ve el equipo de InariMex.
      </p>
      {error && (
        <p
          id={`${id}-error`}
          className="mensaje-campo flex items-start gap-1.5 text-sm font-semibold text-orange-texto"
        >
          <IconoAlerta tamano={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
