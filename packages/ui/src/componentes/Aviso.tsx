import type { HTMLAttributes, ReactNode } from "react";
import { IconoAlerta, IconoInfo, IconoListo } from "../iconos";
import { unir } from "../unir";

export type TonoAviso = "info" | "exito" | "atencion" | "error";

export type PropsAviso = HTMLAttributes<HTMLDivElement> & {
  tono?: TonoAviso;
  titulo?: ReactNode;
};

const tonos: Record<TonoAviso, { clases: string; Icono: typeof IconoInfo }> = {
  info: { clases: "border-sky-300 bg-sky-100 text-navy", Icono: IconoInfo },
  exito: { clases: "border-cumple bg-cumple-fondo text-cumple", Icono: IconoListo },
  atencion: { clases: "border-orange-300 bg-orange-100 text-navy", Icono: IconoAlerta },
  error: { clases: "border-no-cumple bg-no-cumple-fondo text-no-cumple", Icono: IconoAlerta },
};

export function Aviso({ tono = "info", titulo, className, children, ...props }: PropsAviso) {
  const { clases, Icono } = tonos[tono];
  return (
    <div
      role={tono === "error" ? "alert" : "status"}
      className={unir("flex gap-3 rounded-campo border px-4 py-3 text-sm", clases, className)}
      {...props}
    >
      <Icono tamano={20} className="mt-px shrink-0" />
      <div className="flex flex-col gap-0.5">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}
