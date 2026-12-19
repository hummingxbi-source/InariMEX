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
import { AvisosPwa } from "./pwa/AvisosPwa";
import { COLOR_TEMA } from "./pwa/manifiesto";

export const links: Route.LinksFunction = () => [
  { rel: "stylesheet", href: estilos },
  { rel: "manifest", href: "/manifest.webmanifest" },
  { rel: "icon", href: "/iconos/icono.svg", type: "image/svg+xml" },
  { rel: "icon", href: "/iconos/icono-32.png", sizes: "32x32", type: "image/png" },
  { rel: "apple-touch-icon", href: "/iconos/apple-touch-icon.png" },
];

export function Layout({ children }: { children: ReactNode }) {
  const nonce = useNonce();
  return (
    <html lang="es-MX">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content={COLOR_TEMA} />
        {/* iPhone: abre sin barra del navegador al entrar desde la pantalla de inicio (RF-90). */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="InariMex" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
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
  return (
    <>
      <Outlet />
      <AvisosPwa />
    </>
  );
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
