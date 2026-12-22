import { Boton, Logo, Tarjeta } from "@inarimex/ui";
import { data, Form } from "react-router";
import type { Route } from "./+types/inicio";
import { encabezadosPrivados, entrarComoAdmin } from "./acceso.server";

// Entrada del panel de administración (Parte C). PENDIENTE (C): aquí van la cola de verificación,
// el tablero (RF-80) y la moderación.

export function meta(_: Route.MetaArgs) {
  return [{ title: "Administración · InariMex" }, { name: "robots", content: "noindex" }];
}

export const headers = encabezadosPrivados;

export async function loader({ request, context }: Route.LoaderArgs) {
  const { encabezados } = await entrarComoAdmin(request, context.cloudflare.env);
  return data(null, { headers: encabezados });
}

export default function InicioAdmin() {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-mist bg-paper-2">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-3">
          <Logo />
          <Form method="post" action="/salir">
            <Boton type="submit" variante="contorno">
              Salir
            </Boton>
          </Form>
        </div>
      </header>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-10">
        <h1 className="text-3xl font-semibold">Administración</h1>
        <Tarjeta>
          <p className="text-lg text-navy">Entraste con tu segundo factor.</p>
          <p className="mt-1 text-ink-soft">
            Aquí vas a revisar y aprobar a las empresas. Todavía no hay nada que atender desde esta
            pantalla.
          </p>
        </Tarjeta>
      </main>
    </div>
  );
}
