import { type InputHTMLAttributes, type ReactNode, useId, useState } from "react";
import { IconoAlerta, IconoOjo, IconoOjoCerrado } from "../iconos";
import { unir } from "../unir";

export type PropsCampo = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  etiqueta: ReactNode;
  /** Texto de apoyo bajo el campo. */
  ayuda?: ReactNode;
  /** Mensaje que dice qué hacer ("Te faltan 2 dígitos del celular"), nunca un código. */
  error?: string | undefined;
  id?: string;
};

export function Campo({
  etiqueta,
  ayuda,
  error,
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
            esContrasena && "pr-12",
          )}
          {...props}
        />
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
          className="flex items-center gap-1.5 text-sm font-semibold text-orange-texto"
        >
          <IconoAlerta tamano={16} />
          {error}
        </p>
      )}
    </div>
  );
}
