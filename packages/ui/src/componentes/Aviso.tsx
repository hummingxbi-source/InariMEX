import type { HTMLAttributes, ReactNode } from "react";
import { IconoAlerta, IconoInfo, IconoListo } from "../iconos";
import { unir } from "../unir";

export type TonoAviso = "info" | "exito" | "atencion" | "error";

export type PropsAviso = HTMLAttributes<HTMLDivElement> & {
  tono?: TonoAviso;
  titulo?: ReactNode;
};

// Solo colores de la paleta de la marca (REQUERIMIENTOS 9.1). Cada tono se distingue también por su
// ícono y su forma, no solo por el color.
const tonos: Record<TonoAviso, { clases: string; icono: string; Icono: typeof IconoInfo }> = {
  info: { clases: "border-sky-300 bg-sky-100 text-navy", icono: "text-sky-600", Icono: IconoInfo },
  exito: { clases: "border-navy bg-navy text-paper-2", icono: "text-orange", Icono: IconoListo },
  atencion: {
    clases: "border-mist border-l-4 border-l-orange bg-paper-2 text-navy",
    icono: "text-orange-texto",
    Icono: IconoAlerta,
  },
  error: {
    clases: "border-orange-texto border-l-4 bg-paper-2 text-navy",
    icono: "text-orange-texto",
    Icono: IconoAlerta,
  },
};

export function Aviso({ tono = "info", titulo, className, children, ...props }: PropsAviso) {
  const { clases, icono, Icono } = tonos[tono];
  return (
    <div
      role={tono === "error" ? "alert" : "status"}
      className={unir("flex gap-3 rounded-campo border px-4 py-3 text-sm", clases, className)}
      {...props}
    >
      <Icono tamano={20} className={unir("mt-px shrink-0", icono)} />
      <div className="flex flex-col gap-0.5">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}
