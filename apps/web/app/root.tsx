import type { ReactNode } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";
import type { Route } from "./+types/root";
import estilos from "./app.css?url";
import { useNonce } from "./nonce";

export const links: Route.LinksFunction = () => [{ rel: "stylesheet", href: estilos }];

export function Layout({ children }: { children: ReactNode }) {
  const nonce = useNonce();
  return (
    <html lang="es-MX">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#1C3561" />
        <Meta />
        {/* Los estilos no llevan nonce (los permite style-src 'self'); "" evita que tomen el de
            ServerRouter y no coincidan al hidratar. */}
        <Links nonce="" />
      </head>
      <body>
        {children}
        <ScrollRestoration nonce={nonce} />
        <Scripts nonce={nonce} />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const noExiste = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-6">
      <h1 className="text-2xl font-semibold">
        {noExiste ? "No encontramos esta página" : "Algo salió mal"}
      </h1>
      <p className="text-ink-soft">
        {noExiste
          ? "Revisa la dirección o regresa al inicio."
          : "Intenta de nuevo en un momento. Si sigue pasando, escríbenos."}
      </p>
    </main>
  );
}
