import { type PropsIcono, unir } from "@inarimex/ui";
import type { ComponentType, ReactNode } from "react";

export type TonoPendiente = "atencion" | "espera" | "alto";

const TONOS: Record<TonoPendiente, string> = {
  // Algo que la persona tiene que hacer.
  atencion: "bg-orange-100 text-orange-texto",
  // Algo que hace InariMex; la persona solo espera.
  espera: "bg-sky-100 text-navy",
  // Algo que no salió: rechazo, cuenta pausada.
  alto: "bg-no-cumple-fondo text-no-cumple",
};

/**
 * Lo que pide atención en el panel (D-079): quién pide entrar, en qué va la verificación, un
 * rechazo. Sustituye al aviso naranja de una línea: ícono en su recuadro, título, una o dos líneas
 * y la acción a la derecha (abajo en celular). Sin franja de color a un lado (RNF-04).
 */
export function TarjetaPendiente({
  Icono,
  tono = "atencion",
  titulo,
  children,
  accion,
  pie,
}: {
  Icono: ComponentType<PropsIcono>;
  tono?: TonoPendiente;
  titulo: ReactNode;
  children?: ReactNode;
  /** Botón o liga. */
  accion?: ReactNode;
  /** Algo más abajo, separado por una línea: un motivo, una fecha. */
  pie?: ReactNode;
}) {
  return (
    <section className="flex flex-col overflow-hidden rounded-tarjeta border border-mist bg-paper-2">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <span
            aria-hidden="true"
            className={unir(
              "flex size-12 shrink-0 items-center justify-center rounded-campo",
              TONOS[tono],
            )}
          >
            <Icono tamano={24} />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="text-lg leading-snug font-semibold text-balance text-navy">{titulo}</h2>
            {children && <div className="text-pretty text-ink-soft">{children}</div>}
          </div>
        </div>
        {accion && <div className="shrink-0 sm:ml-auto">{accion}</div>}
      </div>
      {pie && <div className="border-t border-mist bg-paper px-4 py-3 sm:px-5">{pie}</div>}
    </section>
  );
}
