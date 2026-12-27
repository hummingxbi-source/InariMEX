import type { ReactNode } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import type { Route } from "./+types/root";
import estilos from "./app.css?url";
import { PantallaDeError } from "./features/errores/PantallaDeError";
import { AnotarFalla, Medicion } from "./medicion/Medicion";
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
      <Medicion />
      <AvisosPwa />
      <Outlet />
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return (
    <>
      <AnotarFalla error={error} />
      <PantallaDeError error={error} />
    </>
  );
}
