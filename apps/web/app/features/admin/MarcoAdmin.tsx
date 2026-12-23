import { Boton, Logo } from "@inarimex/ui";
import type { ReactNode } from "react";
import { Form, Link } from "react-router";

/** Marco de las pantallas de administración. */
export function MarcoAdmin({
  titulo,
  detalle,
  regresar,
  children,
}: {
  titulo: string;
  detalle?: string;
  regresar?: { a: string; texto: string };
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-mist bg-paper-2">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Logo />
          <Form method="post" action="/salir">
            <Boton type="submit" variante="contorno">
              Salir
            </Boton>
          </Form>
        </div>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-2">
          {regresar && (
            <Link
              to={regresar.a}
              className="inline-flex min-h-11 items-center self-start text-sky-600 underline underline-offset-4"
            >
              {regresar.texto}
            </Link>
          )}
          <h1 className="text-3xl font-semibold break-words">{titulo}</h1>
          {detalle && <p className="text-lg text-ink-soft">{detalle}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}
