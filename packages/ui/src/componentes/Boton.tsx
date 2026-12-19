import type { ButtonHTMLAttributes } from "react";
import { unir } from "../unir";

export type VarianteBoton = "principal" | "secundario" | "contorno" | "texto";

export type PropsBoton = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** "principal" es naranja: solo uno por pantalla (RNF-01). */
  variante?: VarianteBoton;
  anchoCompleto?: boolean;
  /** Bloquea el botón y avisa al lector de pantalla mientras se envía. */
  cargando?: boolean;
};

const variantes: Record<VarianteBoton, string> = {
  principal: "bg-orange text-navy hover:bg-orange-300 active:bg-orange-200",
  secundario: "bg-navy text-paper-2 hover:bg-navy-700 active:bg-navy-deep",
  contorno: "border border-mist bg-paper-2 text-navy hover:border-sky-300 hover:bg-sky-100",
  texto: "text-sky-600 underline-offset-4 hover:underline",
};

export const clasesBoton = (variante: VarianteBoton = "principal", anchoCompleto = false) =>
  unir(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-campo px-5 text-base font-semibold",
    "transition-colors select-none",
    "disabled:cursor-not-allowed disabled:opacity-55",
    variantes[variante],
    anchoCompleto && "w-full",
  );

export function Boton({
  variante = "principal",
  anchoCompleto = false,
  cargando = false,
  disabled,
  type = "button",
  className,
  children,
  ...props
}: PropsBoton) {
  return (
    <button
      type={type}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={unir(clasesBoton(variante, anchoCompleto), className)}
      {...props}
    >
      {cargando && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
        />
      )}
      {children}
    </button>
  );
}
