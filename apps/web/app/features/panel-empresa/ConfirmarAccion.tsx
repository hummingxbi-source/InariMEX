import { Boton, clasesBoton, unir } from "@inarimex/ui";
import { type ReactNode, useId, useRef } from "react";
import { Form } from "react-router";

/** Rojo de la paleta (no-cumple): solo para lo que no se puede deshacer. */
export const clasesPeligro = unir(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-campo px-5 text-base font-semibold",
  "boton-ui select-none bg-no-cumple text-paper-2 hover:bg-[#9a3727] disabled:opacity-55",
);

/**
 * Una acción fuerte (quitar a alguien, borrar un borrador) pide confirmar en un diálogo, con el
 * botón en rojo y lo que va a pasar dicho en corto (D-079). Cancelar es lo más fácil: Esc, tocar
 * fuera o el primer botón.
 */
export function ConfirmarAccion({
  boton,
  titulo,
  children,
  confirmar,
  campos,
  enviando = false,
  variante = "contorno",
}: {
  /** Texto del botón que abre el diálogo. */
  boton: string;
  titulo: string;
  /** Qué pasa si confirma. */
  children: ReactNode;
  /** Texto del botón rojo. */
  confirmar: string;
  /** Lo que manda el formulario al confirmar. */
  campos: Record<string, string>;
  enviando?: boolean;
  /** Cómo se ve el botón que abre: contorno rojo o liga roja. */
  variante?: "contorno" | "texto";
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  return (
    <>
      <button
        type="button"
        onClick={() => dialogo.current?.showModal()}
        className={unir(
          variante === "contorno"
            ? unir(
                clasesBoton("contorno", true),
                "border-no-cumple text-no-cumple hover:border-no-cumple hover:bg-no-cumple-fondo",
              )
            : "inline-flex min-h-11 items-center self-start font-medium text-no-cumple underline-offset-4 hover:underline",
        )}
      >
        {boton}
      </button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Esc ya cierra el diálogo; el clic es en el fondo. */}
      <dialog
        ref={dialogo}
        aria-labelledby={idTitulo}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialogo.current?.close();
        }}
        className="dialogo-confirmar m-auto w-[min(28rem,calc(100%-2rem))] rounded-tarjeta border border-mist bg-paper-2 p-0 text-navy"
      >
        <div className="flex flex-col gap-4 p-6">
          <h2 id={idTitulo} className="text-xl font-semibold text-balance">
            {titulo}
          </h2>
          <div className="text-pretty text-ink-soft">{children}</div>
          <Form method="post" className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            {Object.entries(campos).map(([nombre, valor]) => (
              <input key={nombre} type="hidden" name={nombre} value={valor} />
            ))}
            <Boton variante="contorno" onClick={() => dialogo.current?.close()} autoFocus>
              Cancelar
            </Boton>
            <button type="submit" className={clasesPeligro} disabled={enviando}>
              {enviando && (
                <span
                  aria-hidden="true"
                  className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                />
              )}
              {confirmar}
            </button>
          </Form>
        </div>
      </dialog>
    </>
  );
}
