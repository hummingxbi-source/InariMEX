import type { ReactNode } from "react";
import { Zorro } from "../recorrido/Zorro";

/**
 * El zorro en la parte de empresas (docs/IDENTIDAD.md, sección 5): solo su carita, chica, en
 * momentos clave (primer ingreso, pantalla vacía, vacante publicada). Habla en primera persona,
 * con tono sobrio.
 */
export function NotaZorro({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-12 shrink-0 items-end justify-center overflow-hidden rounded-full bg-navy-deep">
        <Zorro className="w-9 translate-y-1" />
      </span>
      <p className="text-ink-soft">{children}</p>
    </div>
  );
}
