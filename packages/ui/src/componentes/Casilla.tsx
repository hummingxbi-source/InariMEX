import { type InputHTMLAttributes, type ReactNode, useId } from "react";
import { unir } from "../unir";

export type PropsCasilla = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & {
  etiqueta: ReactNode;
  id?: string;
};

export function Casilla({ etiqueta, id, className, ...props }: PropsCasilla) {
  const idPropio = useId();
  const idCasilla = id ?? idPropio;
  return (
    <label
      htmlFor={idCasilla}
      className={unir(
        "inline-flex min-h-11 cursor-pointer items-center gap-3 text-base text-ink-soft",
        className,
      )}
    >
      <input
        id={idCasilla}
        type="checkbox"
        className="size-5 shrink-0 cursor-pointer rounded-[4px] accent-navy"
        {...props}
      />
      <span>{etiqueta}</span>
    </label>
  );
}
