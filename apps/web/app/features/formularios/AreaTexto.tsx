import { IconoAlerta, unir } from "@inarimex/ui";
import { type TextareaHTMLAttributes, useId, useState } from "react";

/** Texto largo con su cuenta de caracteres. Misma forma que `Campo`. */
export function AreaTexto({
  etiqueta,
  ayuda,
  error,
  correcto: _,
  maximo,
  defaultValue = "",
  ...props
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "maxLength" | "defaultValue"> & {
  etiqueta: string;
  ayuda?: string;
  error?: string | undefined;
  correcto?: boolean;
  maximo: number;
  defaultValue?: string;
}) {
  const id = useId();
  const [largo, setLargo] = useState(defaultValue.length);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink-soft">
        {etiqueta}
      </label>
      <textarea
        id={id}
        maxLength={maximo}
        defaultValue={defaultValue}
        onInput={(e) => setLargo(e.currentTarget.value.length)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : `${id}-ayuda`}
        className={unir(
          "resize-none rounded-campo border bg-paper-2 px-4 py-3 text-base text-navy",
          "placeholder:text-sky-600 placeholder:italic focus:border-navy focus:outline-none focus:ring-3 focus:ring-sky-200",
          error ? "border-orange-texto" : "border-mist hover:border-sky-300",
        )}
        {...props}
      />
      <div className="flex justify-between gap-4 text-sm text-ink-muted">
        {error ? (
          <p
            id={`${id}-error`}
            className="mensaje-campo flex items-start gap-1.5 font-semibold text-orange-texto"
          >
            <IconoAlerta tamano={16} className="mt-0.5 shrink-0" />
            {error}
          </p>
        ) : (
          <p id={`${id}-ayuda`}>{ayuda}</p>
        )}
        <span className="shrink-0 tabular-nums" aria-hidden="true">
          {largo}/{maximo}
        </span>
      </div>
    </div>
  );
}
