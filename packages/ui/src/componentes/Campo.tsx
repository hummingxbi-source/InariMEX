import { type InputHTMLAttributes, type ReactNode, useId, useState } from "react";
import { IconoAlerta, IconoOjo, IconoOjoCerrado, IconoPalomita } from "../iconos";
import { unir } from "../unir";

export type PropsCampo = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  etiqueta: ReactNode;
  /** Texto de apoyo bajo el campo. */
  ayuda?: ReactNode;
  /** Mensaje que dice qué hacer ("Te faltan 2 dígitos del celular"), nunca un código. */
  error?: string | undefined;
  /** Lo que escribió cumple: muestra una palomita discreta al final del campo. */
  correcto?: boolean;
  id?: string;
};

export function Campo({
  etiqueta,
  ayuda,
  error,
  correcto = false,
  id,
  type = "text",
  className,
  ...props
}: PropsCampo) {
  const idPropio = useId();
  const idCampo = id ?? idPropio;
  const idAyuda = `${idCampo}-ayuda`;
  const idError = `${idCampo}-error`;
  const esContrasena = type === "password";
  const [visible, setVisible] = useState(false);

  const describe = [ayuda && idAyuda, error && idError].filter(Boolean).join(" ") || undefined;

  return (
    <div className={unir("flex flex-col gap-1.5", className)}>
      <label htmlFor={idCampo} className="text-sm font-medium text-ink-soft">
        {etiqueta}
      </label>
      <div className="relative">
        <input
          id={idCampo}
          type={esContrasena && visible ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describe}
          className={unir(
            "min-h-12 w-full rounded-campo border bg-paper-2 px-4 text-base text-navy",
            "placeholder:text-sky-600 placeholder:italic transition-colors",
            "focus:border-navy focus:outline-none focus-visible:outline-none focus:ring-3 focus:ring-sky-200",
            error ? "border-orange-texto" : "border-mist hover:border-sky-300",
            (esContrasena || correcto) && "pr-12",
          )}
          {...props}
        />
        {correcto && !error && !esContrasena && (
          <IconoPalomita
            tamano={20}
            className="palomita pointer-events-none absolute inset-y-0 right-4 my-auto text-cumple"
          />
        )}
        {esContrasena && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-campo text-ink-muted hover:text-navy"
          >
            {visible ? <IconoOjoCerrado tamano={20} /> : <IconoOjo tamano={20} />}
          </button>
        )}
      </div>
      {ayuda && !error && (
        <p id={idAyuda} className="text-sm text-ink-muted">
          {ayuda}
        </p>
      )}
      {error && (
        <p
          id={idError}
          className="mensaje-campo flex items-start gap-1.5 text-sm font-semibold text-orange-texto"
        >
          <IconoAlerta tamano={16} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}
