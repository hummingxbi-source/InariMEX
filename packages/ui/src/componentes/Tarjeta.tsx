import type { HTMLAttributes } from "react";
import { unir } from "../unir";

/** Panel con borde de 1 px en lugar de sombra (RNF-04). */
export function Tarjeta({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={unir("rounded-tarjeta border border-mist bg-paper-2 p-5 sm:p-6", className)}
      {...props}
    />
  );
}
