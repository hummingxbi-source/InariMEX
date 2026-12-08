/// <reference lib="webworker" />
// Service worker de InariMex. Se compila con vite-plugin-pwa (injectManifest) y se sirve en /sw.js.
// Ver reglas.ts para qué se guarda y por qué.
import { cleanupOutdatedCaches, matchPrecache, precacheAndRoute } from "workbox-precaching";
import { registerRoute } from "workbox-routing";
import { PAGINA_SIN_CONEXION } from "./manifiesto";
import { esNavegacion } from "./reglas";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

// Archivos de la versión: se guardan al instalar y se sirven desde el dispositivo.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

self.addEventListener("activate", (evento) => {
  // Precarga de navegación: el navegador pide la página mientras el worker arranca.
  evento.waitUntil(self.registration.navigationPreload?.enable() ?? Promise.resolve());
});

// La versión nueva espera hasta que la persona toque "Actualizar" (RF-93).
self.addEventListener("message", (evento) => {
  if (evento.data?.type === "SKIP_WAITING") void self.skipWaiting();
});

// Pantallas: siempre de la red, nunca de un caché. Sin red, la página estática "sin conexión".
// Va por workbox-routing para que no choque con la ruta de los archivos precargados.
registerRoute(
  ({ request }) => esNavegacion(request, self.location.origin),
  async ({ event, request }) => {
    try {
      const precargada = await (event as FetchEvent).preloadResponse;
      return precargada ?? (await fetch(request));
    } catch {
      return (await matchPrecache(PAGINA_SIN_CONEXION)) ?? Response.error();
    }
  },
);
